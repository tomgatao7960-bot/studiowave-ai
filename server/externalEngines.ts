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

function normalizeColabBaseUrl(rawUrl: string): string {
  return rawUrl.trim().replace(/\/+$/, '').replace(/\/generate$/i, '').replace(/\/health$/i, '');
}

export async function testColabConnection(
  colabUrl: string
): Promise<{ ok: boolean; message: string; gpu?: string }> {
  const base = normalizeColabBaseUrl(colabUrl || '');
  if (!base || !base.startsWith('http')) {
    return { ok: false, message: 'Cole o link HTTPS gerado pelo Google Colab (ex: https://....trycloudflare.com).' };
  }
  try {
    const res = await fetch(`${base}/health`, { signal: AbortSignal.timeout(15_000) });
    if (!res.ok) {
      return { ok: false, message: `Servidor Colab respondeu HTTP ${res.status}. Verifique se a célula 2 está rodando.` };
    }
    const data = (await res.json()) as { ok?: boolean; engine?: string; gpu?: string; maxDurationSec?: number };
    if (data?.ok) {
      return {
        ok: true,
        gpu: data.gpu,
        message: `Conectado! ${data.engine || 'ACE-Step v1.5'} ativo na ${data.gpu || 'GPU T4'} (até ${Math.round(
          (data.maxDurationSec || 300) / 60
        )} min grátis!).`,
      };
    }
    return { ok: false, message: 'Resposta inesperada do servidor Colab.' };
  } catch (err) {
    return {
      ok: false,
      message: `Não foi possível alcançar o Colab (${(err as Error).message}). Confirme que a aba do Colab está aberta e a célula 2 imprimiu o link.`,
    };
  }
}

/**
 * Native Google Colab GPU T4 (ACE-Step v1.5 XL Turbo, 48kHz stereo, up to 5:00) engine!
 */
export async function generateWithColabAceStep(
  settings: AppSettings,
  params: {
    styleTags: string;
    lyrics: string;
    durationSec: number;
    instrumentalOnly: boolean;
    format?: AudioFormat;
  }
): Promise<ExternalAudioResult> {
  const base = normalizeColabBaseUrl(settings.colabUrl || '');
  if (!base) {
    throw new Error('Configure o link do Google Colab nas Configurações antes de gerar.');
  }

  const cappedDuration = Math.max(30, Math.min(300, Math.round(params.durationSec || 150)));
  const wantedFormat: AudioFormat = params.format || settings.preferredAudioFormat || 'mp3';

  const res = await fetch(`${base}/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      style: params.styleTags,
      prompt: params.styleTags,
      lyrics: params.lyrics,
      durationSec: cappedDuration,
      instrumentalOnly: params.instrumentalOnly,
      format: wantedFormat,
    }),
    signal: AbortSignal.timeout(300_000),
  });

  if (!res.ok) {
    const errTxt = await res.text().catch(() => res.statusText);
    throw new Error(`Motor Colab GPU (${res.status}): ${errTxt.slice(0, 220)}`);
  }

  const contentType = res.headers.get('content-type') || '';
  const headerDur = Number(res.headers.get('x-duration-seconds') || 0);
  const audioBuffer = Buffer.from(await res.arrayBuffer());
  if (audioBuffer.length < 4096) {
    throw new Error('Áudio retornado pelo Colab GPU está vazio.');
  }

  const actualFormat: AudioFormat = contentType.includes('wav') ? 'wav' : 'mp3';
  const estimatedDuration =
    headerDur > 0
      ? Math.min(300, headerDur)
      : actualFormat === 'wav' && audioBuffer.length > 44
      ? Math.min(300, Math.round((audioBuffer.length - 44) / (48000 * 4)))
      : Math.min(300, cappedDuration);

  return {
    audioBuffer,
    format: actualFormat,
    estimatedDuration,
    modelUsed: 'Colab GPU • ACE-Step v1.5',
  };
}
