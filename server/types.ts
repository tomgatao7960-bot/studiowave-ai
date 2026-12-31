export type EngineProvider = 'colab-gpu' | 'heartmula' | 'heartmula-v2' | 'gemini' | 'demo' | 'elevenlabs' | 'suno-compatible' | 'custom';
export type LyriaModel = 'lyria-4' | 'lyria-3.5' | 'lyria-3-clip-preview';
export type AudioFormat = 'mp3' | 'wav';

export interface VoiceConfig {
  formation: string; // Voz Masculina, Voz Feminina, Dueto (Homem + Mulher), Coral/Gospel, Banda com Backing Vocals
  timbre: string; // Suave/Aveludada, Rouca/Emocionada, Potente/Rasgada, Grave Profundo, Aguda Cristalina, Sussurrada/Intimista
  emotion: number; // 0 (Calma) -> 100 (Intensa)
  naturalness: number; // 0 -> 100 (default 95: respiração humana, vibrato natural, zero robótico)
  language: string; // Português (Brasil), Inglês, Espanhol, Italiano, Francês, Japonês
}

export interface SyncedLyricLine {
  time: number;
  endTime: number;
  text: string;
  section?: string;
}

export interface Track {
  id: string;
  title: string;
  description: string;
  lyrics: string;
  syncedLyrics: SyncedLyricLine[];
  lyricsSyncSource: 'estimated' | 'ai-transcribed';
  genres: string[];
  instruments: string[];
  voice: VoiceConfig;
  instrumentalOnly: boolean;
  negativePrompt: string;
  technicalPrompt: string;
  duration: number; // seconds
  audioUrl: string;
  audioFormat: AudioFormat;
  coverUrl: string;
  waveform: number[];
  favorite: boolean;
  createdAt: string;
  provider: EngineProvider;
  modelUsed: string;
  interactionId?: string; // Lyria 4 multi-turn ID for Extend & Edit
  parentTrackId?: string;
  editHistory?: string[];
  // Story-to-song metadata
  isStory?: boolean;
  storyMode?: 'single' | 'saga';
  sagaId?: string;
  sagaTitle?: string;
  chapterNumber?: number;
  totalChapters?: number;
  storyTone?: string;
  storyArrangement?: 'cinematic' | 'intimate' | 'groove';
  originalStory?: string;
}

export interface GenerationJob {
  id: string;
  status: 'queued' | 'writing-lyrics' | 'generating-audio' | 'generating-cover' | 'syncing-lyrics' | 'completed' | 'failed';
  progress: number;
  stageLabel: string;
  title?: string;
  trackId?: string;
  track?: Track;
  error?: string;
  createdAt: string;
  sagaId?: string;
  chapterNumber?: number;
  totalChapters?: number;
}

export interface AppSettings {
  provider: EngineProvider;
  geminiApiKey: string;
  hfToken: string;
  colabUrl: string;
  lyriaModel: LyriaModel;
  preferredAudioFormat: AudioFormat;
  autoCoverArt: boolean;
  autoAiSyncLyrics: boolean;
  elevenLabsApiKey: string;
  sunoApiUrl: string;
  sunoApiKey: string;
  customEndpointUrl: string;
  customEndpointKey: string;
}

export interface PublicSettings extends Omit<AppSettings, 'geminiApiKey' | 'hfToken' | 'elevenLabsApiKey' | 'sunoApiKey' | 'customEndpointKey'> {
  hasGeminiKey: boolean;
  geminiKeyMasked: string;
  hasHfToken: boolean;
  hasElevenLabsKey: boolean;
  hasSunoKey: boolean;
  hasCustomKey: boolean;
  effectiveProvider: EngineProvider;
}

export interface GenerateMusicPayload {
  mode: 'auto' | 'custom' | 'story';
  title?: string;
  prompt?: string;
  lyrics?: string;
  genres?: string[];
  instruments?: string[];
  voice?: Partial<VoiceConfig>;
  instrumentalOnly?: boolean;
  negativePrompt?: string;
  durationHint?: number; // seconds hint
  audioFormat?: AudioFormat;
  // Story specific
  storyText?: string;
  storyTone?: string;
  storyArrangement?: 'cinematic' | 'intimate' | 'groove';
  storyFidelity?: 'exact' | 'faithful' | 'creative';
  storyMode?: 'single' | 'saga';
  sagaId?: string;
  sagaTitle?: string;
  chapterNumber?: number;
  totalChapters?: number;
}

export interface SagaChapterPlan {
  chapterNumber: number;
  title: string;
  summary: string;
  emotionalArc: string;
  lyrics: string;
}

export interface SagaPlanResponse {
  sagaTitle: string;
  musicalDna: {
    genres: string[];
    instruments: string[];
    voice: VoiceConfig;
    visualTheme: string;
  };
  chapters: SagaChapterPlan[];
}

export interface LyricVariation {
  id: string;
  angle: string;
  title: string;
  hookPreview: string;
  lyrics: string;
}

export type HarmonizeProfile =
  | 'worship-pro'
  | 'story-aligned'
  | 'ballad-studio'
  | 'band-locked'
  | 'acoustic-pure';

export interface HarmonizeIssue {
  id: string;
  category: 'ptbr' | 'harmony' | 'rhythm' | 'audio';
  severity: 'high' | 'medium' | 'info';
  title: string;
  detail: string;
}

export interface HarmonizeDiagnosis {
  trackId: string;
  qualityScore: number;
  issues: HarmonizeIssue[];
  recommendedProfile: HarmonizeProfile;
  recommendedBpm: number;
  recommendedKey: string;
  recommendedInstruments: string[];
  audioMetrics?: {
    sampleRate?: number;
    channels?: number;
    durationSec?: number;
    meanVolumeDb?: number;
    maxVolumeDb?: number;
    hasFfmpeg: boolean;
  };
}
