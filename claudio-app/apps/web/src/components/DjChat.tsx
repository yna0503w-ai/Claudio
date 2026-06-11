import { Mic, SendHorizontal, ThumbsUp, ThumbsDown, SkipForward, RotateCcw } from "lucide-react";
import type { FormEvent, Dispatch, SetStateAction } from "react";
import { useState } from "react";

export type ChatMessage = {
  id: string;
  author: "user" | "claudio";
  text: string;
  narration?: string[]; // AI DJ 的推荐理由
  trackId?: string; // 关联的歌曲 ID
  showFeedback?: boolean; // 是否显示反馈按钮
};

type DjChatProps = {
  messages: ChatMessage[];
  pending: boolean;
  onSubmit: (message: string) => Promise<void>;
  onFeedback?: (feedback: "like" | "dislike" | "skip" | "similar", trackId?: string) => void;
};

export function DjChat({ messages, pending, onSubmit, onFeedback }: DjChatProps) {
  const [value, setValue] = useState("");
  const [showMoodChips, setShowMoodChips] = useState(true);
  
  const moodChips = [
    { label: "放松", value: "relaxing" },
    { label: "开心", value: "happy" },
    { label: "忧郁", value: "sad" },
    { label: "浪漫", value: "romantic" },
    { label: "怀旧", value: "nostalgic" },
  ];
  
  async function submit(event: FormEvent) {
    event.preventDefault();
    const message = value.trim();
    if (!message || pending) return;
    setValue("");
    setShowMoodChips(false);
    await onSubmit(message);
  }
  
  async function handleMoodChipClick(mood: string) {
    if (pending) return;
    setShowMoodChips(false);
    await onSubmit(`我想听${mood}一点的歌`);
  }
  
  async function handleFeedback(feedback: "like" | "dislike" | "skip" | "similar", trackId?: string) {
    if (onFeedback) {
      onFeedback(feedback, trackId);
    }
    // 发送反馈消息
    await onSubmit(
      feedback === "like" ? "这首喜欢！" :
      feedback === "dislike" ? "这首不好听" :
      feedback === "skip" ? "换一首" : "推荐相似的"
    );
  }

  return (
    <section className="chat-section" aria-label="Claudio DJ チャット">
      <div className="connection-row">
        <span className="live-dot" />
        <strong>Claudio</strong>
        <em>{pending ? "選曲中" : "待機中"}</em>
      </div>
      
      {/* 心情快捷芯片 */}
      {showMoodChips && messages.length === 0 && (
        <div className="mood-chips">
          <span className="chip-label">你现在的心情是？</span>
          <div className="chips-container">
            {moodChips.map((chip) => (
              <button
                key={chip.value}
                className="mood-chip"
                onClick={() => handleMoodChipClick(chip.label)}
                disabled={pending}
              >
                {chip.label}
              </button>
            ))}
          </div>
        </div>
      )}
      
      <div className="messages">
        {messages.map((message) => (
          <article className={`message ${message.author}`} key={message.id}>
            <span className="message-author">
              {message.author === "user" ? "あなた" : "Claudio"}
            </span>
            <p className="message-text">{message.text}</p>
            
            {/* 显示 AI DJ 的推荐理由 */}
            {message.narration && message.narration.length > 0 && (
              <div className="narration">
                <div className="narration-title">🎧 DJ 推荐理由</div>
                {message.narration.map((reason, index) => (
                  <p key={index} className="narration-text">{reason}</p>
                ))}
              </div>
            )}
            
            {/* 显示反馈按钮 */}
            {message.showFeedback && message.trackId && onFeedback && (
              <div className="feedback-buttons">
                <button
                  className="feedback-btn like"
                  onClick={() => handleFeedback("like", message.trackId)}
                  title="喜欢"
                >
                  <ThumbsUp size={16} />
                </button>
                <button
                  className="feedback-btn dislike"
                  onClick={() => handleFeedback("dislike", message.trackId)}
                  title="不喜欢"
                >
                  <ThumbsDown size={16} />
                </button>
                <button
                  className="feedback-btn skip"
                  onClick={() => handleFeedback("skip", message.trackId)}
                  title="换一首"
                >
                  <SkipForward size={16} />
                </button>
                <button
                  className="feedback-btn similar"
                  onClick={() => handleFeedback("similar", message.trackId)}
                  title="相似推荐"
                >
                  <RotateCcw size={16} />
                </button>
              </div>
            )}
          </article>
        ))}
      </div>
      
      <form className="chat-input" onSubmit={submit}>
        <input
          value={value}
          onChange={(event) => setValue(event.currentTarget.value)}
          placeholder="今の気分を Claudio に伝える..."
          aria-label="Claudio へのメッセージ"
          disabled={pending}
        />
        <button type="button" aria-label="音声入力" className="voice-btn">
          <Mic size={19} />
        </button>
        <button type="submit" aria-label="送信" disabled={pending || !value.trim()}>
          <SendHorizontal size={20} />
        </button>
      </form>
    </section>
  );
}
