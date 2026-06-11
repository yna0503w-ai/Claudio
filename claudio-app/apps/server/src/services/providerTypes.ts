import type { DjContext, DjRequest, DjResponse, Track } from "../schemas";

export type ContextService = {
  getContext: () => Promise<DjContext>;
};

export type MusicProvider = {
  search: (input: {
    message: string;
    context: DjContext;
    limit: number;
  }) => Promise<Track[]>;
};

export type LlmProvider = {
  composeDjResponse: (input: {
    request: DjRequest;
    context: DjContext;
    candidates: Track[];
  }) => Promise<DjResponse>;
};

export type TtsProvider = {
  synthesize: (input: {
    text: string;
    style?: string;
  }) => Promise<{ audioUrl?: string; error?: string; provider: string }>;
};

