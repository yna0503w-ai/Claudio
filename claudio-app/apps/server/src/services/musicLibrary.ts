/**
 * 音乐库数据结构和 Seed Data
 * 定义完整的 Song 类型，并提供初始音乐库
 */

export type EnergyLevel = "low" | "medium" | "high";

export interface Song {
  id: string;
  title: string;
  artist: string;
  album?: string;
  genre: string[]; // 风格标签
  mood: string[]; // 心情标签
  bpm: number; // 节拍数
  language: string; // "zh" | "en" | "ja" | "ko" ...
  energy: EnergyLevel; // 能量值
  tags: string[]; // 自定义标签
  similarArtists: string[]; // 相似艺术家
  previewUrl?: string; // 预览链接
  coverUrl?: string; // 封面图
  year?: number; // 发行年份
  duration?: number; // 时长（秒）
}

/**
 * Seed Music Library
 * 包含多种风格、心情、语言的歌曲
 * 后续可扩展为从网易云/QQ音乐 API 动态获取
 */
export const SEED_MUSIC_LIBRARY: Song[] = [
  // ===== 放松/安静 =====
  {
    id: "song-001",
    title: "Midnight Whisper",
    artist: "Luson",
    album: "Night Vibes",
    genre: ["电子", "Chillout"],
    mood: ["relaxing", "chill", "night"],
    bpm: 90,
    language: "en",
    energy: "low",
    tags: ["深夜", "放松", "电子"],
    similarArtists: ["Petit Biscuit", "ODESZA", "Bonobo"],
    year: 2023,
    duration: 240,
  },
  {
    id: "song-002",
    title: "月光",
    artist: "陈绮贞",
    album: "旅行的意义",
    genre: ["民谣", "Indie"],
    mood: ["relaxing", "nostalgic", "acoustic"],
    bpm: 75,
    language: "zh",
    energy: "low",
    tags: ["民谣", "吉他", "夜晚"],
    similarArtists: ["张悬", "曹方", "陈粒"],
    year: 2005,
    duration: 280,
  },
  {
    id: "song-003",
    title: "Hotel California",
    artist: "Eagles",
    album: "Hotel California",
    genre: ["摇滚", "Classic Rock"],
    mood: ["nostalgic", "relaxing", "classic"],
    bpm: 75,
    language: "en",
    energy: "low",
    tags: ["经典", "吉他", "老歌"],
    similarArtists: ["Fleetwood Mac", "Led Zeppelin"],
    year: 1976,
    duration: 390,
  },
  
  // ===== 快乐/振奋 =====
  {
    id: "song-004",
    title: "Sunset Drive",
    artist: "The Midnight",
    album: "Endless Summer",
    genre: ["Synthwave", "Retro"],
    mood: ["happy", "energetic", "summer"],
    bpm: 110,
    language: "en",
    energy: "medium",
    tags: ["复古", "合成器", "驾驶"],
    similarArtists: ["Gunship", "FM-84", "Timecop1983"],
    year: 2016,
    duration: 330,
  },
  {
    id: "song-005",
    title: "平凡之路",
    artist: "朴树",
    album: "平凡之路",
    genre: ["流行", "Rock"],
    mood: ["happy", "reflective", "road trip"],
    bpm: 95,
    language: "zh",
    energy: "medium",
    tags: ["公路", "励志", "旅行"],
    similarArtists: ["许巍", "李宗盛"],
    year: 2014,
    duration: 280,
  },
  
  // ===== 忧郁/感性 =====
  {
    id: "song-006",
    title: "Flower Dance",
    artist: "Dj Okawari",
    album: "A Cup of Coffee",
    genre: ["爵士", "Hip-Hop"],
    mood: ["sad", "melancholic", "reflective"],
    bpm: 85,
    language: "ja",
    energy: "low",
    tags: ["爵士", "咖啡", "雨天"],
    similarArtists: ["Nujabes", "Kensuke Ushio"],
    year: 2009,
    duration: 260,
  },
  {
    id: "song-007",
    title: "曾经我也想过一了百了",
    artist: "中岛美嘉",
    album: "Ordinary",
    genre: ["J-Pop", "Ballad"],
    mood: ["sad", "melancholic", "healing"],
    bpm: 70,
    language: "ja",
    energy: "low",
    tags: ["治愈", "日文", "钢琴"],
    similarArtists: ["宇多田光", "椎名林檎"],
    year: 2013,
    duration: 290,
  },
  
  // ===== 浪漫/温柔 =====
  {
    id: "song-008",
    title: "Plastic Love",
    artist: "竹内玛莉亚",
    album: "Variety",
    genre: ["City Pop", "J-Pop"],
    mood: ["romantic", "chill", "city pop"],
    bpm: 100,
    language: "ja",
    energy: "medium",
    tags: ["城市流行", "复古", "日文"],
    similarArtists: ["山下达郎", "松原みき"],
    year: 1984,
    duration: 310,
  },
  {
    id: "song-009",
    title: "City of Stars",
    artist: "Ryan Gosling & Emma Stone",
    album: "La La Land OST",
    genre: ["Soundtrack", "Jazz"],
    mood: ["romantic", "dreamy", "nostalgic"],
    bpm: 80,
    language: "en",
    energy: "low",
    tags: ["电影", "爵士", "浪漫"],
    similarArtists: ["Justin Hurwitz", "Miles Davis"],
    year: 2016,
    duration: 190,
  },
  
  // ===== 能量/动感 =====
  {
    id: "song-010",
    title: "Night Trouble",
    artist: "Petit Biscuit",
    album: "Presence",
    genre: ["电子", "Future Bass"],
    mood: ["energetic", "night", "dreamy"],
    bpm: 130,
    language: "en",
    energy: "high",
    tags: ["电子", "未来贝斯", "夜晚"],
    similarArtists: ["Luson", "Illenium", "Seven Lions"],
    year: 2020,
    duration: 220,
  },
  {
    id: "song-011",
    title: "Blinding Lights",
    artist: "The Weeknd",
    album: "After Hours",
    genre: ["Synthpop", "Electronic"],
    mood: ["energetic", "happy", "retro"],
    bpm: 125,
    language: "en",
    energy: "high",
    tags: ["合成器", "流行", "动感"],
    similarArtists: ["Dua Lipa", "Daft Punk"],
    year: 2020,
    duration: 200,
  },
  
  // ===== 更多中文歌曲 =====
  {
    id: "song-012",
    title: "少年",
    artist: "梦然",
    album: "少年",
    genre: ["流行", "Ballad"],
    mood: ["reflective", "inspiring", "nostalgic"],
    bpm: 88,
    language: "zh",
    energy: "medium",
    tags: ["励志", "青春", "回忆"],
    similarArtists: ["毛不易", "赵雷"],
    year: 2018,
    duration: 270,
  },
  {
    id: "song-013",
    title: "起风了",
    artist: "买辣椒也用券",
    album: "起风了",
    genre: ["民谣", "Pop"],
    mood: ["romantic", "reflective", "healing"],
    bpm: 82,
    language: "zh",
    energy: "low",
    tags: ["民谣", "治愈", "青春"],
    similarArtists: ["花粥", "陈粒"],
    year: 2017,
    duration: 310,
  },
  
  // ===== 城市流行/City Pop =====
  {
    id: "song-014",
    title: "Stay With Me",
    artist: "松原みき",
    album: "Stay With Me",
    genre: ["City Pop", "J-Pop"],
    mood: ["romantic", "happy", "city pop"],
    bpm: 108,
    language: "ja",
    energy: "medium",
    tags: ["城市流行", "复古", "日文经典"],
    similarArtists: ["竹内玛莉亚", "山下达郎"],
    year: 1979,
    duration: 290,
  },
  
  // ===== 经典老歌 =====
  {
    id: "song-015",
    title: "Shape of My Heart",
    artist: "Sting",
    album: "Ten Summoner's Tales",
    genre: ["Pop Rock", "Jazz"],
    mood: ["relaxing", "reflective", "classic"],
    bpm: 85,
    language: "en",
    energy: "low",
    tags: ["经典", "吉他", "思考"],
    similarArtists: ["The Police", "Phil Collins"],
    year: 1993,
    duration: 280,
  },
];

/**
 * 根据 ID 获取歌曲
 */
export function getSongById(id: string): Song | undefined {
  return SEED_MUSIC_LIBRARY.find((song) => song.id === id);
}

/**
 * 根据艺术家获取所有歌曲
 */
export function getSongsByArtist(artist: string): Song[] {
  return SEED_MUSIC_LIBRARY.filter((song) => song.artist === artist);
}

/**
 * 根据心情标签获取歌曲
 */
export function getSongsByMood(mood: string): Song[] {
  return SEED_MUSIC_LIBRARY.filter((song) => song.mood.includes(mood));
}

/**
 * 根据风格获取歌曲
 */
export function getSongsByGenre(genre: string): Song[] {
  return SEED_MUSIC_LIBRARY.filter((song) => song.genre.includes(genre));
}

/**
 * 获取所有可用的心情标签
 */
export function getAllMoods(): string[] {
  const moods = new Set<string>();
  SEED_MUSIC_LIBRARY.forEach((song) => {
    song.mood.forEach((m) => moods.add(m));
  });
  return Array.from(moods);
}

/**
 * 获取所有可用的风格标签
 */
export function getAllGenres(): string[] {
  const genres = new Set<string>();
  SEED_MUSIC_LIBRARY.forEach((song) => {
    song.genre.forEach((g) => genres.add(g));
  });
  return Array.from(genres);
}
