/**
 * 智能音乐推荐算法
 * 基于用户偏好、心情、上下文进行多维度打分排序
 */

import type { Song } from "./musicLibrary";
import type { UserTasteProfile, FeedbackType } from "./userMemory";

export interface RecommendationInput {
  mood: string;
  message: string;
  context?: {
    timeOfDay?: "morning" | "afternoon" | "evening" | "night";
    dayOfWeek?: string;
    weather?: string;
    location?: string;
  };
}

export interface RecommendationResult {
  song: Song;
  score: number;
  matchReasons: string[];
}

/**
 * 基于标签匹配 + 偏好加权的推荐算法
 * 返回按打分排序的歌曲列表
 */
export function recommendSongs(
  input: RecommendationInput,
  userProfile: UserTasteProfile,
  songs: Song[],
  limit: number = 5
): RecommendationResult[] {
  const results: RecommendationResult[] = songs.map((song) => {
    let score = 0;
    const matchReasons: string[] = [];
    
    // 1. 心情匹配 (权重最高)
    if (song.mood.includes(input.mood)) {
      score += 30;
      matchReasons.push(`匹配心情"${input.mood}"`);
    }
    
    // 2. 风格偏好匹配
    if (userProfile.likedGenres.some((genre) => song.genre.includes(genre))) {
      score += 20;
      matchReasons.push("符合你的风格偏好");
    }
    
    // 3. 禁忌风格降权
    if (userProfile.dislikedGenres.some((genre) => song.genre.includes(genre))) {
      score -= 40;
      matchReasons.push("⚠️ 包含不喜欢的风格");
    }
    
    // 4. 艺术家偏好
    if (userProfile.likedArtists.includes(song.artist)) {
      score += 25;
      matchReasons.push(`你喜欢的艺术家: ${song.artist}`);
    }
    
    if (userProfile.dislikedArtists.includes(song.artist)) {
      score -= 35;
    }
    
    // 5. 相似艺术家推荐
    if (
      song.similarArtists?.some((artist) =>
        userProfile.likedArtists.includes(artist)
      )
    ) {
      score += 15;
      matchReasons.push("相似艺术家推荐");
    }
    
    // 6. 语言偏好
    if (
      userProfile.preferredLanguages.length > 0 &&
      userProfile.preferredLanguages.includes(song.language)
    ) {
      score += 10;
      matchReasons.push(`语言匹配: ${song.language}`);
    }
    
    // 7. 能量值匹配
    const energyMap: Record<string, number> = {
      "low": 0,
      "medium": 1,
      "high": 2,
    };
    const userEnergy = energyMap[userProfile.energyPreference];
    const songEnergy = energyMap[song.energy];
    const energyDiff = Math.abs(userEnergy - songEnergy);
    
    if (energyDiff === 0) {
      score += 15;
      matchReasons.push("能量值匹配");
    } else if (energyDiff === 1) {
      score += 5;
    } else {
      score -= 20;
    }
    
    // 8. BPM 范围匹配（如果有用户历史偏好）
    if (userProfile.energyPreference === "low" && song.bpm < 100) {
      score += 10;
    } else if (userProfile.energyPreference === "high" && song.bpm > 120) {
      score += 10;
    }
    
    // 9. 避免重复播放
    if (userProfile.recentlyPlayedIds.includes(song.id)) {
      score -= 50;
      matchReasons.push("⚠️ 最近播放过");
    }
    
    // 10. 基于最近反馈调整
    const recentLiked = userProfile.recentFeedback
      .filter((f) => f.feedback === "like")
      .slice(0, 5);
    
    if (
      recentLiked.some(
        (f) => f.artist === song.artist
      )
    ) {
      score += 20;
      matchReasons.push("类似你最近喜欢的歌曲");
    }
    
    // 11. 标签匹配（从用户消息中提取）
    const messageLower = input.message.toLowerCase();
    if (song.tags?.some((tag) => messageLower.includes(tag.toLowerCase()))) {
      score += 12;
      matchReasons.push("标签匹配");
    }
    
    // 12. 时间上下文匹配
    if (input.context?.timeOfDay) {
      if (
        input.context.timeOfDay === "night" &&
        song.mood.includes("relaxing")
      ) {
        score += 8;
        matchReasons.push("适合夜晚聆听");
      } else if (
        input.context.timeOfDay === "morning" &&
        song.energy === "low"
      ) {
        score += 8;
        matchReasons.push("适合早晨聆听");
      }
    }
    
    return {
      song,
      score,
      matchReasons,
    };
  });
  
  // 过滤掉分数太低的歌曲（< -50 分说明有强禁忌）
  const filteredResults = results.filter((r) => r.score > -50);
  
  // 按分数降序排序
  const sortedResults = filteredResults.sort((a, b) => b.score - a.score);
  
  // 返回前 N 个结果
  return sortedResults.slice(0, limit);
}

/**
 * 根据用户反馈调整推荐策略
 */
export function adjustRecommendationStrategy(
  feedback: FeedbackType,
  currentMood: string,
  userProfile: UserTasteProfile
): {
  adjustEnergy: "lower" | "raise" | "keep";
  suggestMoodChange: boolean;
  explanation: string;
} {
  let adjustEnergy: "lower" | "raise" | "keep" = "keep";
  let suggestMoodChange = false;
  let explanation = "";
  
  if (feedback === "dislike") {
    adjustEnergy = "lower";
    explanation = "我会避开类似的风格，选更轻柔一点的。";
  } else if (feedback === "like") {
    adjustEnergy = "keep";
    explanation = "很好，我会继续推荐类似的歌曲。";
  } else if (feedback === "skip") {
    suggestMoodChange = true;
    explanation = "看来这首不太适合，让我换一个方向。";
  } else if (feedback === "similar") {
    adjustEnergy = "keep";
    explanation = "好的，我会推荐更多类似的歌曲。";
  }
  
  return {
    adjustEnergy,
    suggestMoodChange,
    explanation,
  };
}

/**
 * 生成推荐理由（自然语言）
 * 这个函数的输出会交给 LLM 进行润色，生成更人性化的 DJ 口播
 */
export function generateMatchReasonText(
  result: RecommendationResult
): string {
  if (result.matchReasons.length === 0) {
    return "这首歌曲可能会适合你。";
  }
  
  // 过滤掉负面理由
  const positiveReasons = result.matchReasons.filter(
    (r) => !r.includes("⚠️")
  );
  
  if (positiveReasons.length === 0) {
    return "虽然不是很完美，但也许会给你惊喜。";
  }
  
  return positiveReasons.slice(0, 3).join("，") + "。";
}
