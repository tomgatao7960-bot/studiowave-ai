export type EngineProvider = 'colab-gpu' | 'heartmula' | 'heartmula-v2' | 'gemini' | 'demo' | 'elevenlabs' | 'suno-compatible' | 'custom';
export type LyriaModel = 'lyria-4' | 'lyria-3.5' | 'lyria-3-clip-preview';
export type AudioFormat = 'mp3' | 'wav';

export type NavSection = 'create' | 'story' | 'harmonize' | 'library' | 'explore' | 'favorites';
export type CreationTab = 'auto' | 'custom' | 'story' | 'harmonize';
export type StoryFidelityMode = 'exact' | 'faithful' | 'creative';

export interface VoiceConfig {
  formation: string;
  timbre: string;
  emotion: number;
  naturalness: number;
  language: string;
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
  duration: number;
  audioUrl: string;
  audioFormat: AudioFormat;
  coverUrl: string;
  waveform: number[];
  favorite: boolean;
  createdAt: string;
  provider: EngineProvider;
  modelUsed: string;
  interactionId?: string;
  parentTrackId?: string;
  editHistory?: string[];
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
  status:
    | 'queued'
    | 'writing-lyrics'
    | 'generating-audio'
    | 'generating-cover'
    | 'syncing-lyrics'
    | 'completed'
    | 'failed';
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

export interface PublicSettings {
  provider: EngineProvider;
  lyriaModel: LyriaModel;
  preferredAudioFormat: AudioFormat;
  autoCoverArt: boolean;
  autoAiSyncLyrics: boolean;
  sunoApiUrl: string;
  customEndpointUrl: string;
  colabUrl: string;
  hasGeminiKey: boolean;
  geminiKeyMasked: string;
  hasHfToken: boolean;
  hasElevenLabsKey: boolean;
  hasSunoKey: boolean;
  hasCustomKey: boolean;
  effectiveProvider: EngineProvider;
}

export interface UpdateSettingsPayload {
  provider?: EngineProvider;
  geminiApiKey?: string;
  hfToken?: string;
  colabUrl?: string;
  clearGeminiKey?: boolean;
  lyriaModel?: LyriaModel;
  preferredAudioFormat?: AudioFormat;
  autoCoverArt?: boolean;
  autoAiSyncLyrics?: boolean;
  elevenLabsApiKey?: string;
  sunoApiUrl?: string;
  sunoApiKey?: string;
  customEndpointUrl?: string;
  customEndpointKey?: string;
}

export interface AutoSongConcept {
  title: string;
  description: string;
  genres: string[];
  instruments: string[];
  voice: VoiceConfig;
  negativePrompt: string;
  lyrics: string;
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
