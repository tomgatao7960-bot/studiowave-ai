import fs from 'node:fs';
import path from 'node:path';
import { AppSettings, PublicSettings, Track } from './types.js';

const ROOT_DIR = process.cwd();
export const STORAGE_DIR = path.join(ROOT_DIR, 'storage');
export const AUDIO_DIR = path.join(STORAGE_DIR, 'audio');
export const COVERS_DIR = path.join(STORAGE_DIR, 'covers');
const LIBRARY_FILE = path.join(STORAGE_DIR, 'library.json');
const SETTINGS_FILE = path.join(STORAGE_DIR, 'settings.json');

export function ensureStorageDirs() {
  for (const dir of [STORAGE_DIR, AUDIO_DIR, COVERS_DIR]) {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }
  if (!fs.existsSync(LIBRARY_FILE)) {
    fs.writeFileSync(LIBRARY_FILE, JSON.stringify({ tracks: [] }, null, 2), 'utf-8');
  }
}

export function getDefaultSettings(): AppSettings {
  const envGemini = process.env.GEMINI_API_KEY?.trim() || '';
  return {
    provider: 'heartmula-v2',
    geminiApiKey: envGemini,
    hfToken: process.env.HF_TOKEN?.trim() || '',
    colabUrl: process.env.COLAB_GPU_URL?.trim() || '',
    lyriaModel: 'lyria-4',
    preferredAudioFormat: 'mp3',
    autoCoverArt: true,
    autoAiSyncLyrics: false,
    elevenLabsApiKey: process.env.ELEVENLABS_API_KEY?.trim() || '',
    sunoApiUrl: process.env.SUNO_API_URL?.trim() || '',
    sunoApiKey: process.env.SUNO_API_KEY?.trim() || '',
    customEndpointUrl: process.env.CUSTOM_MUSIC_ENDPOINT?.trim() || '',
    customEndpointKey: process.env.CUSTOM_MUSIC_API_KEY?.trim() || '',
  };
}

export function loadSettings(): AppSettings {
  ensureStorageDirs();
  const defaults = getDefaultSettings();
  if (!fs.existsSync(SETTINGS_FILE)) {
    return defaults;
  }
  try {
    const raw = JSON.parse(fs.readFileSync(SETTINGS_FILE, 'utf-8')) as Partial<AppSettings>;
    return {
      ...defaults,
      ...raw,
      geminiApiKey: raw.geminiApiKey || defaults.geminiApiKey,
      hfToken: raw.hfToken || defaults.hfToken,
      elevenLabsApiKey: raw.elevenLabsApiKey || defaults.elevenLabsApiKey,
      sunoApiKey: raw.sunoApiKey || defaults.sunoApiKey,
      customEndpointKey: raw.customEndpointKey || defaults.customEndpointKey,
    };
  } catch {
    return defaults;
  }
}

export function saveSettings(partial: Partial<AppSettings>): AppSettings {
  ensureStorageDirs();
  const current = loadSettings();
  const updated: AppSettings = {
    ...current,
    ...partial,
  };
  // If user pasted a Gemini key and was in demo mode, auto-switch to gemini unless explicitly set to demo
  if (partial.geminiApiKey && partial.geminiApiKey.trim().length > 10 && !partial.provider && current.provider === 'demo') {
    updated.provider = 'gemini';
  }
  fs.writeFileSync(SETTINGS_FILE, JSON.stringify(updated, null, 2), 'utf-8');
  return updated;
}

function maskKey(key: string): string {
  if (!key || key.length < 8) return '';
  return `${key.slice(0, 6)}••••••${key.slice(-4)}`;
}

export function getEffectiveProvider(settings: AppSettings): AppSettings['provider'] {
  if (settings.provider === 'demo') return 'demo';
  if (settings.provider === 'heartmula') return 'heartmula';
  if (settings.provider === 'heartmula-v2') return 'heartmula-v2';
  if (settings.provider === 'colab-gpu' && !settings.colabUrl) return 'heartmula-v2';
  if (settings.provider === 'gemini' && !settings.geminiApiKey) return 'heartmula-v2';
  if (settings.provider === 'elevenlabs' && !settings.elevenLabsApiKey) return 'heartmula-v2';
  if (settings.provider === 'suno-compatible' && (!settings.sunoApiUrl || !settings.sunoApiKey)) return 'heartmula-v2';
  if (settings.provider === 'custom' && !settings.customEndpointUrl) return 'heartmula-v2';
  return settings.provider;
}

export function toPublicSettings(settings: AppSettings): PublicSettings {
  return {
    provider: settings.provider,
    lyriaModel: settings.lyriaModel,
    preferredAudioFormat: settings.preferredAudioFormat,
    autoCoverArt: settings.autoCoverArt,
    autoAiSyncLyrics: settings.autoAiSyncLyrics,
    sunoApiUrl: settings.sunoApiUrl,
    customEndpointUrl: settings.customEndpointUrl,
    colabUrl: settings.colabUrl,
    hasGeminiKey: Boolean(settings.geminiApiKey),
    geminiKeyMasked: maskKey(settings.geminiApiKey),
    hasHfToken: Boolean(settings.hfToken),
    hasElevenLabsKey: Boolean(settings.elevenLabsApiKey),
    hasSunoKey: Boolean(settings.sunoApiKey),
    hasCustomKey: Boolean(settings.customEndpointKey),
    effectiveProvider: getEffectiveProvider(settings),
  };
}

export function loadTracks(): Track[] {
  ensureStorageDirs();
  try {
    const raw = JSON.parse(fs.readFileSync(LIBRARY_FILE, 'utf-8')) as { tracks?: Track[] };
    return Array.isArray(raw.tracks) ? raw.tracks : [];
  } catch {
    return [];
  }
}

export function saveTracks(tracks: Track[]): void {
  ensureStorageDirs();
  const tmpFile = `${LIBRARY_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify({ tracks }, null, 2), 'utf-8');
  fs.renameSync(tmpFile, LIBRARY_FILE);
}

export function addTrack(track: Track): Track {
  const tracks = loadTracks();
  tracks.unshift(track);
  saveTracks(tracks);
  return track;
}

export function updateTrack(id: string, patch: Partial<Track>): Track | null {
  const tracks = loadTracks();
  const idx = tracks.findIndex((t) => t.id === id);
  if (idx === -1) return null;
  tracks[idx] = { ...tracks[idx], ...patch };
  saveTracks(tracks);
  return tracks[idx];
}

export function deleteTrack(id: string): boolean {
  const tracks = loadTracks();
  const track = tracks.find((t) => t.id === id);
  if (!track) return false;

  // Clean up audio & cover files if inside storage
  if (track.audioUrl?.startsWith('/storage/audio/')) {
    const filePath = path.join(AUDIO_DIR, path.basename(track.audioUrl));
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  }
  if (track.coverUrl?.startsWith('/storage/covers/')) {
    const filePath = path.join(COVERS_DIR, path.basename(track.coverUrl));
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  }

  saveTracks(tracks.filter((t) => t.id !== id));
  return true;
}

export function saveAudioFile(trackId: string, buffer: Buffer, ext: 'mp3' | 'wav'): string {
  ensureStorageDirs();
  const filename = `${trackId}.${ext}`;
  const fullPath = path.join(AUDIO_DIR, filename);
  fs.writeFileSync(fullPath, buffer);
  return `/storage/audio/${filename}`;
}

export function saveCoverFile(trackId: string, buffer: Buffer, ext: 'png' | 'jpg' | 'webp' | 'svg'): string {
  ensureStorageDirs();
  const filename = `${trackId}.${ext}`;
  const fullPath = path.join(COVERS_DIR, filename);
  fs.writeFileSync(fullPath, buffer);
  return `/storage/covers/${filename}`;
}

export function getLocalAudioPath(audioUrl: string): string | null {
  if (!audioUrl.startsWith('/storage/audio/')) return null;
  const fullPath = path.join(AUDIO_DIR, path.basename(audioUrl));
  return fs.existsSync(fullPath) ? fullPath : null;
}
