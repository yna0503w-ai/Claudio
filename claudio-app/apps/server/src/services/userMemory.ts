/**
 * 用户音乐偏好记忆系统
 * 支持：偏好学习、禁忌记录、反馈追踪、能量值调整
 */

export type FeedbackType = "like" | "dislike" | "similar" | "skip";

export type EnergyPreference = "low" | "medium" | "high";

export interface SongFeedback {
  songId: string;
  songTitle: string;
  artist: string;
  feedback: FeedbackType;
  timestamp: number;
}

export interface UserTasteProfile {
  // 风格偏好
  likedGenres: string[];
  dislikedGenres: string[];
  
  // 艺术家偏好
  likedArtists: string[];
  dislikedArtists: string[];
  
  // 语言和心情偏好
  preferredLanguages: string[];
  preferredMoods: string[];
  
  // 能量偏好（BPM、节奏强度）
  energyPreference: EnergyPreference;
  
  // 最近反馈历史（用于实时调整）
  recentFeedback: SongFeedback[];
  
  // 最近常听的情绪标签
  recentMoods: string[];
  
  // 避免重复的歌曲 ID
  recentlyPlayedIds: string[];
}

const DEFAULT_PROFILE: UserTasteProfile = {
  likedGenres: [],
  dislikedGenres: [],
  likedArtists: [],
  dislikedArtists: [],
  preferredLanguages: [],
  preferredMoods: [],
  energyPreference: "medium",
  recentFeedback: [],
  recentMoods: [],
  recentlyPlayedIds: [],
};

const MAX_RECENT_FEEDBACK = 20;
const MAX_RECENTLY_PLAYED = 50;

/**
 * 从存储中加载用户偏好（当前使用内存，可扩展为 Redis/DB）
 */
export class UserMemoryService {
  private profiles: Map<string, UserTasteProfile> = new Map();
  
  getProfile(userId: string = "default"): UserTasteProfile {
    if (!this.profiles.has(userId)) {
      this.profiles.set(userId, { ...DEFAULT_PROFILE });
    }
    return this.profiles.get(userId)!;
  }
  
  /**
   * 记录用户对歌曲的反馈
   */
  recordFeedback(
    userId: string = "default",
    feedback: SongFeedback
  ): UserTasteProfile {
    const profile = this.getProfile(userId);
    
    // 添加反馈到历史
    profile.recentFeedback.unshift(feedback);
    if (profile.recentFeedback.length > MAX_RECENT_FEEDBACK) {
      profile.recentFeedback = profile.recentFeedback.slice(0, MAX_RECENT_FEEDBACK);
    }
    
    // 记录播放历史（避免重复）
    if (!profile.recentlyPlayedIds.includes(feedback.songId)) {
      profile.recentlyPlayedIds.unshift(feedback.songId);
      if (profile.recentlyPlayedIds.length > MAX_RECENTLY_PLAYED) {
        profile.recentlyPlayedIds = profile.recentlyPlayedIds.slice(0, MAX_RECENTLY_PLAYED);
      }
    }
    
    // 根据反馈更新偏好
    if (feedback.feedback === "like") {
      if (!profile.likedArtists.includes(feedback.artist)) {
        profile.likedArtists.push(feedback.artist);
      }
    } else if (feedback.feedback === "dislike") {
      if (!profile.dislikedArtists.includes(feedback.artist)) {
        profile.dislikedArtists.push(feedback.artist);
      }
    }
    
    this.profiles.set(userId, profile);
    return profile;
  }
  
  /**
   * 记录用户当前心情
   */
  recordMood(userId: string = "default", mood: string): UserTasteProfile {
    const profile = this.getProfile(userId);
    
    if (!profile.preferredMoods.includes(mood)) {
      profile.preferredMoods.push(mood);
    }
    
    // 保持最近 10 个心情标签
    profile.recentMoods.unshift(mood);
    if (profile.recentMoods.length > 10) {
      profile.recentMoods = profile.recentMoods.slice(0, 10);
    }
    
    this.profiles.set(userId, profile);
    return profile;
  }
  
  /**
   * 调整能量偏好（根据用户反馈）
   */
  adjustEnergyPreference(
    userId: string = "default",
    adjustment: "lower" | "raise" | "keep"
  ): UserTasteProfile {
    const profile = this.getProfile(userId);
    
    if (adjustment === "lower") {
      profile.energyPreference = 
        profile.energyPreference === "high" ? "medium" : "low";
    } else if (adjustment === "raise") {
      profile.energyPreference = 
        profile.energyPreference === "low" ? "medium" : "high";
    }
    // "keep" 不变
    
    this.profiles.set(userId, profile);
    return profile;
  }
  
  /**
   * 从用户消息中提取偏好线索
   */
  inferPreferencesFromMessage(
    userId: string = "default",
    message: string
  ): UserTasteProfile {
    const profile = this.getProfile(userId);
    const lowerMsg = message.toLowerCase();
    
    // 提取风格偏好
    const genreKeywords: Record<string, string[]> = {
      "电子": ["电子", "edm", "电音", "techno", "house"],
      "摇滚": ["摇滚", "rock", "朋克", "punk"],
      "民谣": ["民谣", "folk", "吉他"],
      "爵士": ["爵士", "jazz"],
      "古典": ["古典", "classical", "交响"],
      "说唱": ["说唱", "rap", "hip-hop", "嘻哈"],
      "流行": ["流行", "pop"],
      "城市流行": ["city pop", "城市流行"],
    };
    
    for (const [genre, keywords] of Object.entries(genreKeywords)) {
      if (keywords.some(kw => lowerMsg.includes(kw))) {
        if (!profile.likedGenres.includes(genre)) {
          profile.likedGenres.push(genre);
        }
      }
    }
    
    // 提取能量偏好
    if (lowerMsg.includes("太吵") || lowerMsg.includes("安静") || lowerMsg.includes("轻柔")) {
      profile.energyPreference = "low";
    } else if (lowerMsg.includes("提起来") || lowerMsg.includes("兴奋") || lowerMsg.includes("动感")) {
      profile.energyPreference = "high";
    }
    
    // 提取语言偏好
    if (lowerMsg.includes("中文") || lowerMsg.includes("国语")) {
      if (!profile.preferredLanguages.includes("zh")) {
        profile.preferredLanguages.push("zh");
      }
    } else if (lowerMsg.includes("英文") || lowerMsg.includes("英语")) {
      if (!profile.preferredLanguages.includes("en")) {
        profile.preferredLanguages.push("en");
      }
    }
    
    this.profiles.set(userId, profile);
    return profile;
  }
  
  /**
   * 清空用户偏好（重新开始）
   */
  resetProfile(userId: string = "default"): void {
    this.profiles.set(userId, { ...DEFAULT_PROFILE });
  }
  
  /**
   * 导出偏好数据（用于持久化）
   */
  exportProfile(userId: string = "default"): string {
    return JSON.stringify(this.getProfile(userId), null, 2);
  }
  
  /**
   * 导入偏好数据（从持久化恢复）
   */
  importProfile(userId: string = "default", data: string): void {
    try {
      const profile = JSON.parse(data);
      this.profiles.set(userId, { ...DEFAULT_PROFILE, ...profile });
    } catch (e) {
      console.error("Failed to import profile:", e);
    }
  }
}
