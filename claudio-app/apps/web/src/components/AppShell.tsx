import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  ChevronUp,
  ExternalLink,
  Loader2,
  MoreVertical,
  Pause,
  Play,
  Radio,
  Search,
  SendHorizontal,
  ShoppingCart,
  Volume2
} from "lucide-react";
import { requestDjSession, requestLyrics, requestTts, type ApiTrack, type LyricsLine } from "../lib/api";
import { toAbsoluteAudioUrl } from "../lib/audio";
import { lyricIndex, pickLyricsTrackForPlayback } from "../lib/lyrics";
import { speakChinese } from "../lib/speech";
import { formatDuration } from "../lib/time";
import { sourceLinkLabel, trackSourceLabel } from "../lib/tracks";
import { Waveform } from "./Waveform";

type ServiceState = "checking" | "online" | "offline";
type Mood = "relax" | "heal" | "focus" | "romance" | "alone";

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
};

const moodOptions: Array<{ id: Mood; label: string; prompt: string }> = [
  { id: "relax", label: "放松", prompt: "我想放松一点，给我一首轻盈、不压迫的歌。" },
  { id: "heal", label: "治愈", prompt: "今天有点累，想听温柔治愈但不悲伤的音乐。" },
  { id: "focus", label: "专注", prompt: "我需要专注工作，推荐一首有空间感的背景音乐。" },
  { id: "romance", label: "浪漫", prompt: "想要一点浪漫 but 克制的夜晚氛围。" },
  { id: "alone", label: "孤独", prompt: "想听适合一个人待着的歌，但不要太沉重。" }
];

function uuid() {
  return crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
}

function serviceLabel(state: ServiceState) {
  if (state === "online") return "ONLINE";
  if (state === "offline") return "OFFLINE";
  return "SYNC";
}

function Header() {
  return (
    <header className="dd-header">
      <div className="dd-logo" aria-label="Radio DD">
        DD
      </div>
      <nav className="dd-nav" aria-label="Primary">
        <button className="is-active" type="button">
          Station
        </button>
        <button type="button">Discover</button>
        <button type="button">About</button>
      </nav>
      <div className="dd-header-tools">
        <button type="button" aria-label="Search">
          <Search size={17} />
        </button>
        <button type="button" aria-label="Library">
          <ShoppingCart size={17} />
        </button>
      </div>
    </header>
  );
}

function CentralRadio({
  active,
  playing,
  onTune
}: {
  active: boolean;
  playing: boolean;
  onTune: () => void;
}) {
  return (
    <section className="station-hero" aria-label="Radio DD station">
      <div className="frequency-label left">FM</div>
      <div className="frequency-label left-num">88</div>
      <div className="frequency-label right-num">108</div>
      <div className="frequency-label right">MHz</div>

      <button
        className={`organic-radio ${active ? "is-tuned" : ""}`}
        type="button"
        onClick={onTune}
        aria-label="Tune in AI radio"
      >
        <span className="radio-rings" />
        <span className="radio-body">
          <span className="speaker-grille" />
          <span className="warm-core">
            <Waveform active={playing} compact bars={9} />
          </span>
        </span>
      </button>
    </section>
  );
}

function IntroCopy({ onTune }: { onTune: () => void }) {
  return (
    <section className="intro-copy" aria-label="Radio DD intro">
      <span className="station-number">02</span>
      <h1>
        RADIO DD <span>.</span>
      </h1>
      <h2>AI RADIO STATION</h2>
      <p>由 AI 驱动的电台，实时感知氛围与情绪，为你生成独一无二的声音体验。</p>
      <button type="button" onClick={onTune}>
        <Play size={14} />
        TUNE IN NOW
      </button>
    </section>
  );
}

function TrackArtwork({ tone = 0 }: { tone?: number }) {
  return (
    <span className={`track-art tone-${tone}`} aria-hidden="true">
      <span />
    </span>
  );
}

function CompactNowPlaying({ track, playing }: { track?: ApiTrack; playing: boolean }) {
  return (
    <aside className="now-playing-card" aria-label="Now playing">
      <TrackArtwork tone={1} />
      <span>NOW PLAYING</span>
      <strong>{track?.title ?? "No signal"}</strong>
      <em>{track?.artist ?? "Tune in to start"}</em>
      <Waveform active={playing} compact bars={5} />
    </aside>
  );
}

// Fixed the typo in romance mood option in Chinese to match previous version exactly
const moodOptionsFixed: Array<{ id: Mood; label: string; prompt: string }> = [
  { id: "relax", label: "放松", prompt: "我想放松一点，给我一首轻盈、不压迫的歌。" },
  { id: "heal", label: "治愈", prompt: "今天有点累，想听温柔治愈但不悲伤的音乐。" },
  { id: "focus", label: "专注", prompt: "我需要专注工作，推荐一首有空间感的背景音乐。" },
  { id: "romance", label: "浪漫", prompt: "想要一点浪漫但克制的夜晚氛围。" },
  { id: "alone", label: "孤独", prompt: "想听适合一个人待着的歌，但不要太沉重。" }
];

function ChatPanel({
  messages,
  pending,
  input,
  mood,
  serviceState,
  primaryTrack,
  secondaryTrack,
  playingTrackId,
  onMood,
  onInput,
  onSubmit,
  onPlay,
  onLyrics
}: {
  messages: ChatMessage[];
  pending: boolean;
  input: string;
  mood: Mood;
  serviceState: ServiceState;
  primaryTrack?: ApiTrack;
  secondaryTrack?: ApiTrack;
  playingTrackId?: string;
  onMood: (mood: Mood) => void;
  onInput: (value: string) => void;
  onSubmit: (event: FormEvent) => void;
  onPlay: (track: ApiTrack) => void;
  onLyrics: (track: ApiTrack) => void;
}) {
  return (
    <section className="ai-dj-panel" aria-label="AI DJ panel">
      <div className="panel-title">
        <strong>AI DJ</strong>
        <span data-state={serviceState}>{serviceLabel(serviceState)}</span>
      </div>

      <div className="dialogue">
        {messages.slice(-4).map((message) => (
          <p className={message.role === "user" ? "from-user" : "from-ai"} key={message.id}>
            {message.text}
          </p>
        ))}
        {pending ? (
          <p className="from-ai thinking">
            <Loader2 size={14} className="spin" />
            正在为你挑选频率...
          </p>
        ) : null}
      </div>

      <div className="mood-section">
        <span>MOOD</span>
        <div>
          {moodOptionsFixed.map((item) => (
            <button
              className={item.id === mood ? "selected" : ""}
              type="button"
              key={item.id}
              onClick={() => onMood(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="panel-track-stack">
        {primaryTrack ? (
          <RecommendationCard
            track={primaryTrack}
            tone={0}
            playing={playingTrackId === primaryTrack.id}
            onPlay={() => onPlay(primaryTrack)}
            onLyrics={() => onLyrics(primaryTrack)}
          />
        ) : null}
        {secondaryTrack ? (
          <RecommendationCard
            track={secondaryTrack}
            tone={1}
            playing={playingTrackId === secondaryTrack.id}
            featured
            onPlay={() => onPlay(secondaryTrack)}
            onLyrics={() => onLyrics(secondaryTrack)}
          />
        ) : null}
      </div>

      <form className="dj-input" onSubmit={onSubmit}>
        <input
          value={input}
          onChange={(event) => onInput(event.currentTarget.value)}
          placeholder="和 AI DJ 聊聊..."
          aria-label="Message AI DJ"
        />
        <button type="submit" aria-label="Send message" disabled={pending || !input.trim()}>
          {pending ? <Loader2 size={18} className="spin" /> : <SendHorizontal size={18} />}
        </button>
      </form>
    </section>
  );
}

function RecommendationCard({
  track,
  tone,
  playing,
  featured = false,
  onPlay,
  onLyrics
}: {
  track: ApiTrack;
  tone: number;
  playing: boolean;
  featured?: boolean;
  onPlay: () => void;
  onLyrics: () => void;
}) {
  return (
    <article className={`recommend-card ${featured ? "featured" : ""}`} aria-label={`${track.title} recommendation`}>
      <TrackArtwork tone={tone} />
      <div>
        <span>{featured ? "LYRICS READY" : "NOW PLAYING"}</span>
        <strong>{track.title}</strong>
        <em>{track.artist}</em>
        <small>
          {track.providerUrl ? (
            <a href={track.providerUrl} target="_blank" rel="noreferrer" aria-label={`Open source for ${track.title}`}>
              {trackSourceLabel(track)}
            </a>
          ) : (
            trackSourceLabel(track)
          )}{" "}
          / {formatDuration(track.durationSec)}
        </small>
      </div>
      {track.providerUrl ? (
        <a
          className="source-mini"
          href={track.providerUrl}
          target="_blank"
          rel="noreferrer"
          aria-label={`${sourceLinkLabel(track)}：${track.title}`}
          title={sourceLinkLabel(track)}
        >
          <ExternalLink size={15} />
        </a>
      ) : (
        <span className="source-mini-placeholder" aria-hidden="true" />
      )}
      <button type="button" onClick={onPlay} aria-label={`Play ${track.title}`}>
        {playing ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" />}
      </button>
      <button className="lyrics-mini" type="button" onClick={onLyrics} aria-label={`Show lyrics for ${track.title}`}>
        <ChevronUp size={14} />
      </button>
    </article>
  );
}

function LyricsPanel({
  track,
  lyrics,
  progress,
  loading,
  error
}: {
  track?: ApiTrack;
  lyrics: LyricsLine[];
  progress: number;
  loading: boolean;
  error: string;
}) {
  const activeIndex = lyricIndex(lyrics, progress);
  const activeLineRef = useRef<HTMLParagraphElement | null>(null);

  useEffect(() => {
    activeLineRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [activeIndex, track?.id]);

  return (
    <aside className="lyrics-panel" aria-label="Lyrics">
      <div className="lyrics-heading">
        <strong>LYRICS</strong>
        <MoreVertical size={17} />
      </div>

      <div className="lyrics-track">
        <span>{track ? track.title : "Select a song"}</span>
        <em>{track ? track.artist : "AI DJ Luna"}</em>
      </div>

      <div className="lyric-scroll" data-testid="lyrics-scroll">
        {loading ? (
          <p className="lyric-muted">歌词加载中...</p>
        ) : error ? (
          <p className="lyric-muted">{error}</p>
        ) : lyrics.length > 0 ? (
          lyrics.map((line, index) => (
            <p
              className={index === activeIndex ? "active" : ""}
              key={`${line.timeSec}-${line.text}`}
              ref={index === activeIndex ? activeLineRef : undefined}
            >
              {line.text}
            </p>
          ))
        ) : (
          <p className="lyric-muted">点击第二张音乐卡显示歌词回滚。</p>
        )}
      </div>

      <div className="lyrics-footer">
        <span>LIVE</span>
        <Waveform active={activeIndex >= 0} compact bars={5} />
        <time>
          {formatDuration(progress)} / {formatDuration(track?.durationSec ?? 0)}
        </time>
      </div>
    </aside>
  );
}

function Transport({
  track,
  playing,
  progress,
  onToggle
}: {
  track?: ApiTrack;
  playing: boolean;
  progress: number;
  onToggle: () => void;
}) {
  return (
    <footer className="transport-bar" aria-label="Playback controls">
      <div className="transport-track">
        <TrackArtwork tone={1} />
        <div>
          <strong>{track?.title ?? "No signal"}</strong>
          <span>{track?.artist ?? "Tune in to start"}</span>
        </div>
        <Waveform active={playing} compact bars={8} />
      </div>

      <div className="transport-controls">
        <button type="button" aria-label={playing ? "Pause" : "Play"} onClick={onToggle}>
          {playing ? <Pause size={22} fill="currentColor" /> : <Play size={22} fill="currentColor" />}
        </button>
      </div>

      <div className="transport-volume">
        <Volume2 size={17} />
        <span>
          <i style={{ width: `${Math.min(100, Math.max(0, (progress / Math.max(track?.durationSec ?? 1, 1)) * 100))}%` }} />
        </span>
        <Radio size={17} />
      </div>
    </footer>
  );
}

export function AppShell() {
  const [serviceState, setServiceState] = useState<ServiceState>("checking");
  const [isTuned, setIsTuned] = useState(false);
  const [tracks, setTracks] = useState<ApiTrack[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [activeLyricsId, setActiveLyricsId] = useState("");
  const [lyrics, setLyrics] = useState<LyricsLine[]>([]);
  const [lyricsLoading, setLyricsLoading] = useState(false);
  const [lyricsError, setLyricsError] = useState("");
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [playError, setPlayError] = useState("");
  const [pending, setPending] = useState(false);
  const [input, setInput] = useState("");
  const [mood, setMood] = useState<Mood>("relax");
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "intro-a",
      role: "assistant",
      text: "夜色很好，适合听点温柔的声音。"
    },
    {
      id: "intro-b",
      role: "assistant",
      text: "要不要试试带有薄风气息的轻电子？"
    },
    {
      id: "intro-u",
      role: "user",
      text: "好啊，来点放松的。"
    },
    {
      id: "intro-c",
      role: "assistant",
      text: "好的，为你准备了一段特别的频道。希望你会喜欢。"
    }
  ]);

  const musicRef = useRef(new Audio());
  const speechRef = useRef(new Audio());

  const selected = useMemo(
    () => tracks.find((track) => track.id === selectedId) ?? tracks[0],
    [selectedId, tracks]
  );
  const activeLyricsTrack = useMemo(
    () => tracks.find((track) => track.id === activeLyricsId) ?? selected,
    [activeLyricsId, selected, tracks]
  );
  const secondaryTrack = tracks.find((track) => track.id !== selected?.id) ?? tracks[1];

  useEffect(() => {
    let cancelled = false;
    async function checkHealth() {
      try {
        const response = await fetch("/api/health");
        if (!cancelled) setServiceState(response.ok ? "online" : "offline");
      } catch {
        if (!cancelled) setServiceState("offline");
      }
    }
    void checkHealth();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const audio = musicRef.current;
    audio.volume = 0.82;
    const onTime = () => setProgress(audio.currentTime);
    const onEnded = () => {
      setProgress(audio.duration || selected?.durationSec || 0);
      setIsPlaying(false);
    };
    const onError = () => {
      setPlayError("当前音源无法播放，请换一首网易云或 QQ 音乐结果。");
      setIsPlaying(false);
    };

    audio.addEventListener("timeupdate", onTime);
    audio.addEventListener("ended", onEnded);
    audio.addEventListener("error", onError);
    return () => {
      audio.removeEventListener("timeupdate", onTime);
      audio.removeEventListener("ended", onEnded);
      audio.removeEventListener("error", onError);
    };
  }, [selected?.durationSec]);

  async function playTrack(track: ApiTrack) {
    setIsTuned(true);
    setSelectedId(track.id);
    setPlayError("");
    void loadLyrics(track);

    const url = track.audioUrl || track.previewUrl;
    if (!url) {
      setPlayError("这首歌只有元数据，暂时没有可播放音源。");
      setIsPlaying(false);
      return;
    }

    const audio = musicRef.current;
    const nextSrc = toAbsoluteAudioUrl(url);

    try {
      if (audio.src !== nextSrc) {
        audio.pause();
        audio.src = nextSrc;
        audio.load();
        setProgress(0);
      }
      await audio.play();
      setIsPlaying(true);
    } catch {
      setPlayError("播放没有启动，请换一首推荐或稍后再试。");
      setIsPlaying(false);
    }
  }

  async function togglePlay() {
    if (!selected) return;
    if (isPlaying) {
      musicRef.current.pause();
      setIsPlaying(false);
      return;
    }
    await playTrack(selected);
  }

  async function speak(text: string) {
    try {
      const result = await requestTts(text);
      if (result.audioUrl) {
        const speech = speechRef.current;
        speech.src = toAbsoluteAudioUrl(result.audioUrl);
        await speech.play();
        return;
      }
      speakChinese(text);
    } catch {
      speakChinese(text);
    }
  }

  async function loadLyrics(track: ApiTrack) {
    setActiveLyricsId(track.id);
    setLyricsError("");
    if (track.lyrics?.length) {
      setLyrics(track.lyrics);
      return;
    }

    setLyricsLoading(true);
    try {
      const nextLyrics = await requestLyrics(track);
      setLyrics(nextLyrics);
      if (nextLyrics.length === 0) setLyricsError("这首歌暂时没有可用歌词。");
    } catch {
      setLyrics([]);
      setLyricsError("歌词暂时没有加载成功。");
    } finally {
      setLyricsLoading(false);
    }
  }

  async function submitPrompt(event: FormEvent) {
    event.preventDefault();
    const message = input.trim();
    if (!message || pending) return;

    setIsTuned(true);
    setMessages((items) => [...items, { id: uuid(), role: "user", text: message }]);
    setInput("");
    setPending(true);
    setPlayError("");

    try {
      const session = await requestDjSession(message);
      const nextTracks = session.queue;
      const primary = nextTracks.find((track) => track.id === session.selectedTrackId) ?? nextTracks[0];

      if (primary) {
        setTracks(nextTracks);
        setSelectedId(primary.id);
        setProgress(0);
        setIsPlaying(false);
        musicRef.current.pause();
        const nextLyricsTrack = pickLyricsTrackForPlayback(primary, nextTracks[0]);
        if (nextLyricsTrack) void loadLyrics(nextLyricsTrack);
      } else {
        setTracks([]);
        setSelectedId("");
        setActiveLyricsId("");
        setLyrics([]);
        setProgress(0);
        setIsPlaying(false);
        musicRef.current.pause();
      }

      const assistantText =
        session.reply ||
        (primary
          ? `收到，我先从 ${primary.title} 开始，让这个频道慢慢进入你的情绪。`
          : "没有找到可播放的网易云或 QQ 音乐结果，请换个歌名或歌手再试。");

      setMessages((items) => [...items, { id: uuid(), role: "assistant", text: assistantText }]);
      void speak(session.narration[0]?.text ?? assistantText);
    } catch {
      const fallbackText = "AI DJ 服务暂时没有连上，也没有拿到网易云或 QQ 音乐结果。请换个歌名或稍后再试。";
      setMessages((items) => [...items, { id: uuid(), role: "assistant", text: fallbackText }]);
      setTracks([]);
      setSelectedId("");
      setActiveLyricsId("");
      setLyrics([]);
      setProgress(0);
      setIsPlaying(false);
      musicRef.current.pause();
    } finally {
      setPending(false);
    }
  }

  function chooseMood(nextMood: Mood) {
    setMood(nextMood);
    setInput(moodOptionsFixed.find((item) => item.id === nextMood)?.prompt ?? "");
  }

  function tuneAndPlay() {
    if (selected) {
      void playTrack(selected);
      return;
    }
    setIsTuned(true);
  }

  return (
    <section className={`ai-radio-app ${isTuned ? "is-tuned" : ""}`} aria-label="Claudio AI radio">
      <div className="dd-frame">
        <Header />

        <main className="station-layout">
          <IntroCopy onTune={tuneAndPlay} />
          <CentralRadio active={isTuned} playing={isPlaying || pending} onTune={tuneAndPlay} />
          {isTuned ? (
            <div className="interactive-panels">
              <ChatPanel
                messages={messages}
                pending={pending}
                input={input}
                mood={mood}
                serviceState={serviceState}
                primaryTrack={selected}
                secondaryTrack={secondaryTrack}
                playingTrackId={isPlaying ? selectedId : undefined}
                onMood={chooseMood}
                onInput={setInput}
                onSubmit={submitPrompt}
                onPlay={playTrack}
                onLyrics={loadLyrics}
              />
              <LyricsPanel
                track={activeLyricsTrack}
                lyrics={lyrics}
                progress={activeLyricsTrack?.id === selected?.id ? progress : 0}
                loading={lyricsLoading}
                error={lyricsError}
              />
            </div>
          ) : (
            <CompactNowPlaying track={selected} playing={isPlaying} />
          )}
        </main>

        <div className="station-dots" aria-hidden="true">
          <span />
          <span className="active" />
          <span />
        </div>
      </div>

      <Transport track={selected} playing={isPlaying} progress={progress} onToggle={togglePlay} />
      {playError ? <p className="playback-toast">{playError}</p> : null}
    </section>
  );
}
