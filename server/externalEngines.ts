import { AppSettings, AudioFormat } from './types.js';

export interface ExternalAudioResult {
  audioBuffer: Buffer;
  format: AudioFormat;
  estimatedDuration: number;
  modelUsed: string;
}

/**
 * Pluggable adapter for ElevenLabs Music API
 */
export async function generateWithElevenLabs(
  settings: AppSettings,
  technicalPrompt: string,
  durationMs = 120_000
): Promise<ExternalAudioResult> {
  if (!settings.elevenLabsApiKey) {
    throw new Error('Chave ELEVENLABS_API_KEY não configurada.');
  }

  const res = await fetch('https://api.elevenlabs.io/v1/music/compose', {
    method: 'POST',
    headers: {
      'xi-api-key': settings.elevenLabsApiKey,
      'Content-Type': 'application/json',
      Accept: 'audio/mpeg',
    },
    body: JSON.stringify({
      prompt: technicalPrompt,
      music_length_ms: Math.max(15_000, Math.min(240_000, durationMs)),
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => res.statusText);
    throw new Error(`ElevenLabs Music API (${res.status}): ${errText}`);
  }

  const arrayBuf = await res.arrayBuffer();
  const audioBuffer = Buffer.from(arrayBuf);
  return {
    audioBuffer,
    format: 'mp3',
    estimatedDuration: Math.round(durationMs / 1000),
    modelUsed: 'eleven-music-v1',
  };
}

/**
 * Pluggable adapter for Suno-compatible REST API gateways
 */
export async function generateWithSunoCompatible(
  settings: AppSettings,
  params: {
    title: string;
    lyrics: string;
    genres: string[];
    technicalPrompt: string;
    instrumentalOnly: boolean;
  }
): Promise<ExternalAudioResult> {
  if (!settings.sunoApiUrl || !settings.sunoApiKey) {
    throw new Error('Configure a URL e a chave da API Suno-compatível nas Configurações.');
  }

  const res = await fetch(settings.sunoApiUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${settings.sunoApiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      title: params.title,
      prompt: params.lyrics || params.technicalPrompt,
      tags: params.genres.join(', '),
      style: params.technicalPrompt,
      make_instrumental: params.instrumentalOnly,
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => res.statusText);
    throw new Error(`API Suno-compatível (${res.status}): ${errText}`);
  }

  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('audio/')) {
    const audioBuffer = Buffer.from(await res.arrayBuffer());
    return {
      audioBuffer,
      format: contentType.includes('wav') ? 'wav' : 'mp3',
      estimatedDuration: Math.max(20, Math.round(audioBuffer.length / 24000)),
      modelUsed: 'suno-compatible',
    };
  }

  const json = (await res.json()) as { audio_url?: string; audioUrl?: string; audio_base64?: string; duration?: number };
  if (json.audio_base64) {
    const audioBuffer = Buffer.from(json.audio_base64, 'base64');
    return {
      audioBuffer,
      format: 'mp3',
      estimatedDuration: json.duration || Math.round(audioBuffer.length / 24000),
      modelUsed: 'suno-compatible',
    };
  }

  const targetUrl = json.audio_url || json.audioUrl;
  if (!targetUrl) {
    throw new Error('A API externa respondeu sem audio_url ou audio_base64.');
  }

  const audioRes = await fetch(targetUrl);
  if (!audioRes.ok) throw new Error('Falha ao baixar o áudio retornado pela API externa.');
  const audioBuffer = Buffer.from(await audioRes.arrayBuffer());
  return {
    audioBuffer,
    format: targetUrl.endsWith('.wav') ? 'wav' : 'mp3',
    estimatedDuration: json.duration || Math.round(audioBuffer.length / 24000),
    modelUsed: 'suno-compatible',
  };
}

/**
 * Pluggable adapter for Custom REST Audio Endpoints (ACE-Step / YuE / DiffRhythm / Self-hosted)
 */
export async function generateWithCustomEndpoint(
  settings: AppSettings,
  payload: Record<string, unknown>
): Promise<ExternalAudioResult> {
  if (!settings.customEndpointUrl) {
    throw new Error('Configure a URL do endpoint customizado nas Configurações.');
  }

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (settings.customEndpointKey) {
    headers.Authorization = `Bearer ${settings.customEndpointKey}`;
  }

  const res = await fetch(settings.customEndpointUrl, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => res.statusText);
    throw new Error(`Endpoint customizado (${res.status}): ${errText}`);
  }

  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('audio/')) {
    const audioBuffer = Buffer.from(await res.arrayBuffer());
    return {
      audioBuffer,
      format: contentType.includes('wav') ? 'wav' : 'mp3',
      estimatedDuration: Math.max(20, Math.round(audioBuffer.length / 24000)),
      modelUsed: 'custom-endpoint',
    };
  }

  const json = (await res.json()) as { audio_base64?: string; audio_url?: string; format?: AudioFormat; duration?: number };
  if (json.audio_base64) {
    const audioBuffer = Buffer.from(json.audio_base64, 'base64');
    return {
      audioBuffer,
      format: json.format === 'wav' ? 'wav' : 'mp3',
      estimatedDuration: json.duration || 120,
      modelUsed: 'custom-endpoint',
    };
  }
  if (json.audio_url) {
    const dl = await fetch(json.audio_url);
    const audioBuffer = Buffer.from(await dl.arrayBuffer());
    return {
      audioBuffer,
      format: json.audio_url.endsWith('.wav') ? 'wav' : 'mp3',
      estimatedDuration: json.duration || 120,
      modelUsed: 'custom-endpoint',
    };
  }

  throw new Error('Endpoint customizado não retornou áudio válido.');
}
