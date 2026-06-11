import type { DjContext, DjRequest, DjResponse, Track } from "../schemas";
import { createMockLlmProvider } from "../providers/mockLlmProvider";
import { readSeedTracks } from "../providers/mockMusicProvider";
import type { ContextService, LlmProvider, MusicProvider } from "./providerTypes";
import { UserMemoryService, type FeedbackType } from "./userMemory";
import { recommendSongs, adjustRecommendationStrategy } from "./recommendation";
import { SEED_MUSIC_LIBRARY, type Song as LibrarySong } from "./musicLibrary";
import { buildDjSystemPrompt } from "./prompt";

const MUSIC_QUEUE_SIZE = 5;
const DEFAULT_MUSIC_SEARCH_TIMEOUT_MS = 4_000;
const DEFAULT_LLM_TIMEOUT_MS = 3_000;

// 全局用户记忆服务实例（可扩展为 Redis/DB）
const userMemory = new UserMemoryService();

function onceAsync<T>(callback: () => Promise<T> | T): () => Promise<T> {
  let result: Promise<T> | undefined;
  return () => {
    result ??= Promise.resolve().then(callback);
    return result;
  };
}

async function withTimeoutFallback<T>(
  operation: Promise<T>,
  timeoutMs: number,
  fallback: () => Promise<T> | T
): Promise<T> {
  const fallbackOnce = onceAsync(fallback);
  let timeoutId: ReturnType<typeof setTimeout> | undefined;

  const timeout = new Promise<T>((resolve, reject) => {
    timeoutId = setTimeout(() => {
      fallbackOnce().then(resolve, reject);
    }, Math.max(1, timeoutMs));
  });

  try {
    return await Promise.race([operation.catch(() => fallbackOnce()), timeout]);
  } finally {
    if (timeoutId) {
      clearTimeout(timeoutId);
    }
  }
}

async function readLocalFallbackTracks(limit = MUSIC_QUEUE_SIZE) {
  return (await readSeedTracks()).slice(0, limit);
}

/**
 * 从用户消息中提取心情标签
 */
function extractMoodFromMessage(message: string): string {
  const moodKeywords: Record<string, string[]> = {
    happy: ["开心", "快乐", "高兴", "兴奋", "愉快", "happy", "joy"],
    sad: ["难过", "伤心", "悲伤", "忧郁", "低落", "sad", "down"],
    relaxing: ["放松", "安静", "平静", "休息", "chill", "relax"],
    energetic: ["动感", "兴奋", "嗨", "活力", "energetic", "party"],
    romantic: ["浪漫", "恋爱", "温柔", "甜蜜", "romantic", "love"],
    nostalgic: ["回忆", "怀旧", "老歌", "以前", "nostalgic", "memory"],
    reflective: ["思考", "沉思", "安静", "独处", "reflect", "think"],
    melancholic: ["忧郁", "感伤", "淡淡忧伤", "melancholic", "blue"],
  };

  const lowerMsg = message.toLowerCase();
  for (const [mood, keywords] of Object.entries(moodKeywords)) {
    if (keywords.some((kw) => lowerMsg.includes(kw))) {
      return mood;
    }
  }

  return "relaxing";
}

/**
 * 将 Track 转换为内部 Song 类型（用于推荐算法）
 */
function trackToSong(track: Track): LibrarySong {
  return {
    id: track.id,
    title: track.title,
    artist: track.artist,
    album: track.album,
    genre: track.tags.filter(
      (t) =>
        !["netease", "lxmusic", "local", "selected", "candidate"].includes(t)
    ),
    mood: track.mood.length > 0 ? track.mood : ["relaxing"],
    bpm: 120, // 默认 BPM，后续可从音频分析获取
    language: /[\u4e00-\u9fff]/.test(track.title || track.artist)
      ? "zh"
      : "en",
    energy: "medium" as const,
    tags: track.tags,
    similarArtists: [],
    duration: track.durationSec,
  };
}

/**
 * 将内部 Song 转回 Track 类型
 */
function songToTrack(song: LibrarySong, original?: Track): Track {
  return (
    original ?? {
      id: song.id,
      title: song.title,
      artist: song.artist,
      album: song.album,
      durationSec: song.duration ?? 200,
      source: "local",
      tags: song.tags,
      mood: song.mood,
    }
  );
}

/**
 * 加载候选歌曲（从音乐提供商或本地 fallback）
 */
async function loadCandidates(input: {
  request: DjRequest;
  musicProvider: MusicProvider;
  fallbackMusicProvider?: MusicProvider;
  musicSearchTimeoutMs?: number;
}, context: DjContext, allowLocalFallback: boolean): Promise<Track[]> {
  const fallbackTracks = async (): Promise<Track[]> => {
    if (input.fallbackMusicProvider) {
      try {
        const tracks = await input.fallbackMusicProvider.search({
          message: input.request.message,
          context,
          limit: MUSIC_QUEUE_SIZE,
        });
        if (tracks.length > 0) return tracks;
      } catch {
        // Fall through
      }
    }

    return allowLocalFallback ? readLocalFallbackTracks() : [];
  };

  try {
    const candidates = await withTimeoutFallback(
      input.musicProvider.search({
        message: input.request.message,
        context,
        limit: MUSIC_QUEUE_SIZE,
      }),
      input.musicSearchTimeoutMs ?? DEFAULT_MUSIC_SEARCH_TIMEOUT_MS,
      fallbackTracks
    );

    return candidates.length > 0 ? candidates : await fallbackTracks();
  } catch {
    return await fallbackTracks();
  }
}

/**
 * 使用推荐算法 + LLM 生成智能 DJ 回复
 */
async function generateIntelligentDjResponse(input: {
  request: DjRequest;
  context: DjContext;
  candidates: Track[];
  llmProvider: LlmProvider;
  llmTimeoutMs?: number;
  userId?: string;
}): Promise<DjResponse> {
  const userId = input.userId || "default";
  const userMessage = input.request.message;

  // 1. 提取用户心情
  const mood = extractMoodFromMessage(userMessage);

  // 2. 更新用户偏好（从消息中推断）
  userMemory.inferPreferencesFromMessage(userId, userMessage);
  userMemory.recordMood(userId, mood);

  // 3. 获取用户偏好档案
  const userProfile = userMemory.getProfile(userId);

  // 4. 将 Track 转为内部 Song 用于推荐算法
  const songs: LibrarySong[] = input.candidates.map((track) =>
    trackToSong(track)
  );

  // 5. 使用推荐算法打分排序
  const recommendations = recommendSongs(
    { mood, message: userMessage, context: {} },
    userProfile,
    songs.length > 0 ? songs : SEED_MUSIC_LIBRARY,
    MUSIC_QUEUE_SIZE
  );

  if (recommendations.length === 0) {
    return {
      reply:
        "让我再想想，刚才的推荐可能不太适合你。能告诉我更具体一点吗？比如你想听什么风格、什么语言、或者现在是什么心情？",
      selectedTrackId: "",
      queue: [],
      narration: [],
    };
  }

  // 6. 选择得分最高的歌曲，转回 Track
  const topRecommendation = recommendations[0];
  const selectedLibrarySong = topRecommendation.song;

  // 尝试找到原始 Track（保留 audioUrl 等字段）
  const originalTrack = input.candidates.find(
    (t) =>
      t.id === selectedLibrarySong.id ||
      t.title === selectedLibrarySong.title
  );
  const selectedTrack = songToTrack(selectedLibrarySong, originalTrack);

  // 7. 构建 DJ 的系统提示词（包含用户偏好）
  const systemPrompt = buildDjSystemPrompt({
    useAdvancedMode: true,
    userProfile,
  });

  // 8. 调用 LLM 生成自然语言回复和推荐理由
  const extendedContext = {
    ...input.context,
    // 扩展字段供 LLM provider 内部使用
    systemPrompt,
    userProfile,
    selectedSong: selectedLibrarySong,
    matchReasons: topRecommendation.matchReasons,
    mood,
  } as unknown as DjContext;

  const composeInput = {
    request: input.request,
    context: extendedContext,
    candidates: [selectedTrack],
  };
  const mockLlmProvider = createMockLlmProvider();
  const djResponse = await withTimeoutFallback(
    input.llmProvider.composeDjResponse(composeInput),
    input.llmTimeoutMs ?? DEFAULT_LLM_TIMEOUT_MS,
    () => mockLlmProvider.composeDjResponse(composeInput)
  );

  // 9. 记录播放历史
  userMemory.recordFeedback(userId, {
    songId: selectedTrack.id,
    songTitle: selectedTrack.title,
    artist: selectedTrack.artist,
    feedback: "like",
    timestamp: Date.now(),
  });

  // 10. 构建完整的 queue（所有推荐结果都转为 Track）
  const queue: Track[] = recommendations.map((r) => {
    const orig = input.candidates.find(
      (t) =>
        t.id === r.song.id ||
        t.title === r.song.title
    );
    return songToTrack(r.song, orig);
  });

  return {
    reply:
      djResponse.reply ||
      `我为你选了一首歌：${selectedTrack.title} - ${selectedTrack.artist}`,
    selectedTrackId: selectedTrack.id,
    queue,
    narration: djResponse.narration || [],
  };
}

export async function createDjSession(input: {
  request: DjRequest;
  contextService: ContextService;
  musicProvider: MusicProvider;
  fallbackMusicProvider?: MusicProvider;
  llmProvider: LlmProvider;
  musicSearchTimeoutMs?: number;
  llmTimeoutMs?: number;
  allowLocalFallback?: boolean;
  userId?: string;
}): Promise<DjResponse> {
  const context = await input.contextService.getContext();
  const allowLocalFallback = input.allowLocalFallback ?? true;
  const userId = input.userId || "default";

  // 检查用户消息是否包含反馈
  const userMessage = input.request.message.toLowerCase();
  const isFeedback =
    userMessage.includes("喜欢") ||
    userMessage.includes("不好听") ||
    userMessage.includes("换一首") ||
    userMessage.includes("相似") ||
    userMessage.includes("跳过");

  if (isFeedback) {
    let feedbackType: FeedbackType = "like";
    if (userMessage.includes("不好听") || userMessage.includes("不喜欢")) {
      feedbackType = "dislike";
    } else if (userMessage.includes("换一首") || userMessage.includes("跳过")) {
      feedbackType = "skip";
    } else if (userMessage.includes("相似")) {
      feedbackType = "similar";
    }

    // 调整用户偏好
    const strategy = adjustRecommendationStrategy(
      feedbackType,
      userMemory.getProfile(userId).recentMoods[0] || "relaxing",
      userMemory.getProfile(userId)
    );

    userMemory.adjustEnergyPreference(userId, strategy.adjustEnergy);

    // 重新生成推荐
    const candidates = await loadCandidates(
      {
        request: input.request,
        musicProvider: input.musicProvider,
        fallbackMusicProvider: input.fallbackMusicProvider,
        musicSearchTimeoutMs: input.musicSearchTimeoutMs,
      },
      context,
      allowLocalFallback
    );

    return generateIntelligentDjResponse({
      request: input.request,
      context,
      candidates,
      llmProvider: input.llmProvider,
      llmTimeoutMs: input.llmTimeoutMs,
      userId,
    });
  }

  // 正常推荐流程
  const candidates = await loadCandidates(
    {
      request: input.request,
      musicProvider: input.musicProvider,
      fallbackMusicProvider: input.fallbackMusicProvider,
      musicSearchTimeoutMs: input.musicSearchTimeoutMs,
    },
    context,
    allowLocalFallback
  );

  if (candidates.length === 0) {
    return {
      reply: "没有找到可播放的结果，让我用本地音乐库为你推荐几首。",
      selectedTrackId: "",
      queue: [],
      narration: [],
    };
  }

  // 使用智能推荐逻辑
  return generateIntelligentDjResponse({
    request: input.request,
    context,
    candidates,
    llmProvider: input.llmProvider,
    llmTimeoutMs: input.llmTimeoutMs,
    userId,
  });
}
