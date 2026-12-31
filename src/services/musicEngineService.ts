import {
  AudioFormat,
  AutoSongConcept,
  GenerationJob,
  HarmonizeDiagnosis,
  HarmonizeProfile,
  LyricVariation,
  PublicSettings,
  SagaChapterPlan,
  SagaPlanResponse,
  Track,
  UpdateSettingsPayload,
  VoiceConfig,
} from '../types/music';

const API_BASE = '/api';

async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
    ...init,
  });
  if (!res.ok) {
    let message = `Erro HTTP ${res.status}`;
    try {
      const data = (await res.json()) as { error?: string; message?: string };
      message = data.error || data.message || message;
    } catch {
      // keep default
    }
    throw new Error(message);
  }
  return (await res.json()) as T;
}

/**
 * Local client-side mirror of the optimized technical prompt preview
 * so the user can inspect exactly what will be sent to the audio engine.
 */
export function buildTechnicalPromptPreview(params: {
  title?: string;
  description?: string;
  genres: string[];
  instruments: string[];
  voice: VoiceConfig;
  instrumentalOnly: boolean;
  negativePrompt?: string;
  isStory?: boolean;
  storyTone?: string;
}): string {
  const genreStr = params.genres.length ? params.genres.join(' + ') : 'MPB + Acústico';
  const instStr = params.instruments.length
    ? params.instruments.join(', ')
    : 'Violão de Aço, Piano de Cauda, Baixo Elétrico, Bateria Acústica';
  const voiceStr = params.instrumentalOnly
    ? 'Apenas Instrumental (sem vocais)'
    : `${params.voice.formation} • ${params.voice.timbre} • ${params.voice.language} • Emoção ${params.voice.emotion}% • Naturalidade Humana ${params.voice.naturalness}%`;
  const lines = [
    `[ESTILO] ${genreStr}`,
    params.isStory ? `[HISTÓRIA CANTADA] Tom: ${params.storyTone || 'Emocionante'}` : null,
    `[VOZ] ${voiceStr}`,
    `[INSTRUMENTOS] ${instStr}`,
    params.description?.trim() ? `[DIREÇÃO] ${params.description.trim()}` : null,
    params.negativePrompt?.trim() ? `[EVITAR] ${params.negativePrompt.trim()}` : null,
  ].filter(Boolean);
  return lines.join('\n');
}

/**
 * Decoupled Music Engine Service Layer (`musicEngineService.ts`).
 * Ready to communicate with Google Gemini Lyria 4, ElevenLabs, Suno-compatible,
 * custom GPU endpoints (ACE-Step / YuE / DiffRhythm), or local Demo Mode seamlessly.
 */
export const musicEngineService = {
  getSettings(): Promise<PublicSettings> {
    return apiRequest<PublicSettings>('/settings');
  },

  updateSettings(payload: UpdateSettingsPayload): Promise<PublicSettings> {
    return apiRequest<PublicSettings>('/settings', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  testGeminiKey(geminiApiKey?: string): Promise<{ ok: boolean; message: string }> {
    return apiRequest<{ ok: boolean; message: string }>('/settings/test-gemini', {
      method: 'POST',
      body: JSON.stringify({ geminiApiKey }),
    });
  },

  testColabUrl(colabUrl?: string): Promise<{ ok: boolean; message: string; gpu?: string }> {
    return apiRequest<{ ok: boolean; message: string; gpu?: string }>('/settings/test-colab', {
      method: 'POST',
      body: JSON.stringify({ colabUrl }),
    });
  },

  getTracks(): Promise<Track[]> {
    return apiRequest<Track[]>('/tracks');
  },

  getJobs(): Promise<GenerationJob[]> {
    return apiRequest<GenerationJob[]>('/jobs');
  },

  getJob(jobId: string): Promise<GenerationJob> {
    return apiRequest<GenerationJob>(`/jobs/${jobId}`);
  },

  surpriseMe(language = 'Português (Brasil)', moodHint?: string): Promise<AutoSongConcept> {
    return apiRequest<AutoSongConcept>('/surprise', {
      method: 'POST',
      body: JSON.stringify({ language, moodHint }),
    });
  },

  generateLyrics(params: {
    prompt: string;
    genres: string[];
    instruments: string[];
    voice: VoiceConfig;
    isStory?: boolean;
    storyTone?: string;
    storyFidelity?: 'exact' | 'faithful' | 'creative';
  }): Promise<{ title: string; lyrics: string }> {
    return apiRequest<{ title: string; lyrics: string }>('/lyrics/generate', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  },

  generateStoryLyricVariations(params: {
    storyExcerpt: string;
    genres: string[];
    instruments: string[];
    voice: VoiceConfig;
    storyTone?: string;
    storyFidelity?: 'exact' | 'faithful' | 'creative';
    count?: number;
    existingTitles?: string[];
  }): Promise<{ variations: LyricVariation[] }> {
    return apiRequest<{ variations: LyricVariation[] }>('/story/lyrics-variations', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  },

  planStorySaga(params: {
    storyText: string;
    storyTone: string;
    chapterCount: number;
    genres: string[];
    instruments: string[];
    voice: VoiceConfig;
  }): Promise<SagaPlanResponse> {
    return apiRequest<SagaPlanResponse>('/story/plan-saga', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  },

  startGeneration(payload: {
    mode: 'auto' | 'custom' | 'story';
    title?: string;
    prompt?: string;
    lyrics?: string;
    genres?: string[];
    instruments?: string[];
    voice?: Partial<VoiceConfig>;
    instrumentalOnly?: boolean;
    negativePrompt?: string;
    durationHint?: number;
    audioFormat?: AudioFormat;
    storyText?: string;
    storyTone?: string;
    storyArrangement?: 'cinematic' | 'intimate' | 'groove';
    storyFidelity?: 'exact' | 'faithful' | 'creative';
    storyMode?: 'single' | 'saga';
  }): Promise<GenerationJob> {
    return apiRequest<GenerationJob>('/generate', {
      method: 'POST',
      body: JSON.stringify({
        ...payload,
        durationHint: payload.durationHint
          ? Math.max(30, Math.min(600, payload.durationHint))
          : 300,
      }),
    });
  },

  startStorySaga(payload: {
    sagaTitle: string;
    storyText: string;
    storyTone: string;
    storyArrangement?: 'cinematic' | 'intimate' | 'groove';
    genres: string[];
    instruments: string[];
    voice: Partial<VoiceConfig>;
    negativePrompt?: string;
    durationHint?: number;
    chapters: SagaChapterPlan[];
  }): Promise<{ sagaId: string; jobs: GenerationJob[] }> {
    return apiRequest<{ sagaId: string; jobs: GenerationJob[] }>('/story/generate-saga', {
      method: 'POST',
      body: JSON.stringify({
        ...payload,
        durationHint: payload.durationHint
          ? Math.max(30, Math.min(600, payload.durationHint))
          : 300,
      }),
    });
  },

  extendOrEditTrack(
    trackId: string,
    payload: { action: 'extend' | 'edit'; instruction: string; extraLyrics?: string }
  ): Promise<GenerationJob> {
    return apiRequest<GenerationJob>(`/tracks/${trackId}/extend`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  syncLyricsWithAI(trackId: string): Promise<Track> {
    return apiRequest<Track>(`/tracks/${trackId}/sync-lyrics`, {
      method: 'POST',
    });
  },

  diagnoseTrack(trackId: string): Promise<HarmonizeDiagnosis> {
    return apiRequest<HarmonizeDiagnosis>('/harmonize/diagnose', {
      method: 'POST',
      body: JSON.stringify({ trackId }),
    });
  },

  prepareHarmonizedLyrics(params: {
    title: string;
    lyrics: string;
    genres: string[];
    bpm: number;
    musicalKey: string;
    isStory?: boolean;
    preserveOriginalWords?: boolean;
  }): Promise<{ title: string; polishedLyrics: string; changesSummary: string[] }> {
    return apiRequest<{ title: string; polishedLyrics: string; changesSummary: string[] }>(
      '/harmonize/prepare-lyrics',
      {
        method: 'POST',
        body: JSON.stringify(params),
      }
    );
  },

  uploadAudioForHarmonize(params: {
    filename: string;
    audioBase64: string;
    title?: string;
    lyrics?: string;
    genres?: string[];
    instruments?: string[];
  }): Promise<Track> {
    return apiRequest<Track>('/harmonize/upload', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  },

  runHarmonizeTrack(params: {
    trackId: string;
    mode: 'reproduce' | 'master-only';
    profile: HarmonizeProfile;
    bpm: number;
    musicalKey: string;
    applyFfmpegMaster: boolean;
    fixInstruments: boolean;
    fixPtBr: boolean;
    preserveOriginalWords: boolean;
    title?: string;
    lyrics?: string;
    genres?: string[];
    instruments?: string[];
    voice?: Partial<VoiceConfig>;
    durationHint?: number;
  }): Promise<GenerationJob> {
    return apiRequest<GenerationJob>('/harmonize/run', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  },

  toggleFavorite(trackId: string, favorite: boolean): Promise<Track> {
    return apiRequest<Track>(`/tracks/${trackId}`, {
      method: 'PATCH',
      body: JSON.stringify({ favorite }),
    });
  },

  deleteTrack(trackId: string): Promise<{ ok: boolean }> {
    return apiRequest<{ ok: boolean }>(`/tracks/${trackId}`, {
      method: 'DELETE',
    });
  },

  /**
   * Downloads track in either native format or client-side decoded uncompressed WAV
   * so BOTH MP3 and WAV download buttons work cleanly for every single song!
   */
  async downloadTrack(track: Track, requestedFormat: AudioFormat): Promise<void> {
    const safeName =
      track.title
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9_-]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 60) || 'studiowave_track';

    // Direct server download when requested format matches stored file (or MP3 requested on MP3)
    if (requestedFormat === track.audioFormat) {
      const a = document.createElement('a');
      a.href = `${API_BASE}/tracks/${track.id}/download`;
      a.download = `${safeName}.${requestedFormat}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      return;
    }

    // If WAV requested from an MP3 track -> decode via Web Audio API into lossless 16-bit PCM WAV!
    if (requestedFormat === 'wav') {
      const res = await fetch(track.audioUrl);
      const arrayBuf = await res.arrayBuffer();
      const ctx = new AudioContext();
      const audioBuf = await ctx.decodeAudioData(arrayBuf);
      const wavBlob = audioBufferToWavBlob(audioBuf);
      await ctx.close();
      triggerBlobDownload(wavBlob, `${safeName}.wav`);
      return;
    }

    // Fallback: if MP3 requested on a Demo WAV track, serve the high-quality stored audio directly
    const a = document.createElement('a');
    a.href = `${API_BASE}/tracks/${track.id}/download`;
    a.download = `${safeName}.${track.audioFormat}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  },
};

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function audioBufferToWavBlob(buffer: AudioBuffer): Blob {
  const numChannels = Math.min(2, buffer.numberOfChannels);
  const sampleRate = buffer.sampleRate;
  const numFrames = buffer.length;
  const blockAlign = numChannels * 2;
  const byteRate = sampleRate * blockAlign;
  const dataSize = numFrames * blockAlign;
  const out = new ArrayBuffer(44 + dataSize);
  const view = new DataView(out);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  const channels: Float32Array[] = [];
  for (let c = 0; c < numChannels; c++) {
    channels.push(buffer.getChannelData(c));
  }

  let offset = 44;
  for (let i = 0; i < numFrames; i++) {
    for (let c = 0; c < numChannels; c++) {
      const sample = Math.max(-1, Math.min(1, channels[c][i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }

  return new Blob([out], { type: 'audio/wav' });
}
