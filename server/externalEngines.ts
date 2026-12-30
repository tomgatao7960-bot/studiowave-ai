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
 * Uses async /jobs + polling to completely eliminate Cloudflare 100s HTTP 524 timeouts!
 */
export async function generateWithColabAceStep(
  settings: AppSettings,
  params: {
    styleTags: string;
    lyrics: string;
    durationSec: number;
    instrumentalOnly: boolean;
    format?: AudioFormat;
    vocalLanguage?: string;
  },
  onProgress?: (label: string, progress?: number) => void
): Promise<ExternalAudioResult> {
  const base = normalizeColabBaseUrl(settings.colabUrl || '');
  if (!base) {
    throw new Error('Configure o link do Google Colab nas Configurações antes de gerar.');
  }

  const wantedFormat: AudioFormat = params.format || settings.preferredAudioFormat || 'mp3';

  // Detect real GPU name & hardware duration limit from Colab /health (L4 = 600s / 10 min, T4 = 300s / 5 min)
  let gpuLabel = 'GPU Colab';
  let colabMaxSec = 300;
  try {
    const hRes = await fetch(`${base}/health`, { signal: AbortSignal.timeout(8_000) });
    if (hRes.ok) {
      const hJson = (await hRes.json()) as { gpu?: string; maxDurationSec?: number };
      if (hJson?.gpu) gpuLabel = hJson.gpu;
      if (typeof hJson?.maxDurationSec === 'number' && hJson.maxDurationSec >= 60) {
        colabMaxSec = Math.min(600, hJson.maxDurationSec);
      } else if (/L4|A100|H100/i.test(gpuLabel)) {
        colabMaxSec = 600;
      }
    }
  } catch {
    // keep safe defaults
  }

  const cappedDuration = Math.max(30, Math.min(colabMaxSec, Math.round(params.durationSec || 180)));

  const bodyJson = JSON.stringify({
    style: params.styleTags,
    prompt: params.styleTags,
    lyrics: params.lyrics,
    durationSec: cappedDuration,
    instrumentalOnly: params.instrumentalOnly,
    format: wantedFormat,
    language: params.vocalLanguage || 'pt',
    vocalLanguage: params.vocalLanguage || 'pt',
  });

  // 1. Try Async Queue (/jobs) first — completely immune to Cloudflare 100s HTTP 524 timeout!
  const jobStart = await fetch(`${base}/jobs`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: bodyJson,
    signal: AbortSignal.timeout(25_000),
  });

  if (jobStart.ok) {
    const { jobId } = (await jobStart.json()) as { jobId?: string };
    if (!jobId) {
      throw new Error('Servidor Colab não retornou jobId.');
    }

    // Poll every 3 seconds (up to 10 minutes max) — each poll takes < 100ms through Cloudflare!
    const startedAt = Date.now();
    let finalDuration = cappedDuration;
    let jobCompleted = false;
    while (Date.now() - startedAt < 600_000) {
      await new Promise((r) => setTimeout(r, 3000));
      const pollRes = await fetch(`${base}/jobs/${jobId}`, { signal: AbortSignal.timeout(20_000) });
      if (!pollRes.ok) {
        // Transient Cloudflare hiccup — keep polling unless 404
        if (pollRes.status === 404) {
          throw new Error('Sessão do Colab foi reiniciada durante a geração. Tente novamente.');
        }
        continue;
      }
      const st = (await pollRes.json()) as {
        status: string;
        elapsedSec?: number;
        duration?: number;
        error?: string;
      };
      const elapsed = Math.round(st.elapsedSec || (Date.now() - startedAt) / 1000);
      const estPct = Math.min(82, 42 + Math.round((elapsed / Math.max(45, cappedDuration * 0.55)) * 38));
      onProgress?.(`${gpuLabel} compondo música 48 kHz (${elapsed}s decorridos)...`, estPct);

      if (st.status === 'failed') {
        throw new Error(`Erro na ${gpuLabel} do Colab: ${st.error || 'Falha interna'}`);
      }
      if (st.status === 'completed') {
        finalDuration = Math.min(colabMaxSec, st.duration || cappedDuration);
        jobCompleted = true;
        break;
      }
    }

    if (!jobCompleted) {
      throw new Error(
        `Tempo limite atingido aguardando a ${gpuLabel} do Colab (10 min). Verifique se a aba do Colab continua conectada e tente novamente.`
      );
    }

    onProgress?.('Baixando master 48 kHz pronto do Colab...', 86);
    let audioRes: Response | null = null;
    for (let attempt = 1; attempt <= 4; attempt++) {
      try {
        const r = await fetch(`${base}/jobs/${jobId}/audio`, {
          signal: AbortSignal.timeout(120_000),
        });
        if (r.ok) {
          audioRes = r;
          break;
        }
        if (attempt < 4 && (r.status === 530 || r.status === 502 || r.status === 503 || r.status === 524)) {
          onProgress?.(`Reconectando ao túnel Colab para baixar áudio (tentativa ${attempt + 1}/4)...`, 88);
          await new Promise((res) => setTimeout(res, 2500));
          continue;
        }
        throw new Error(`Falha ao baixar áudio do Colab (HTTP ${r.status}).`);
      } catch (dlErr) {
        if (attempt >= 4) throw dlErr;
        await new Promise((res) => setTimeout(res, 2500));
      }
    }
    if (!audioRes) {
      throw new Error('Falha ao baixar áudio do Colab após 4 tentativas.');
    }

    const contentType = audioRes.headers.get('content-type') || '';
    const headerDur = Number(audioRes.headers.get('x-duration-seconds') || finalDuration);
    const audioBuffer = Buffer.from(await audioRes.arrayBuffer());
    if (audioBuffer.length < 4096) {
      throw new Error('Áudio retornado pelo Colab GPU está vazio.');
    }

    const actualFormat: AudioFormat = contentType.includes('wav') ? 'wav' : 'mp3';
    return {
      audioBuffer,
      format: actualFormat,
      estimatedDuration: Math.min(colabMaxSec, headerDur || finalDuration),
      modelUsed: `${gpuLabel} • ACE-Step v1.5`,
    };
  }

  // Detect expired/offline Cloudflare tunnel right away instead of double-failing on /generate
  if (jobStart.status === 530 || jobStart.status === 502 || jobStart.status === 503) {
    throw new Error(
      `O túnel do Google Colab expirou ou foi desconectado (HTTP ${jobStart.status}). Abra a aba do Colab, rode a célula do servidor e clique no botão verde "Conectar StudioWave".`
    );
  }

  // 2. Fallback for older Colab v1 notebook (404 on /jobs) -> /generate
  const res = await fetch(`${base}/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: bodyJson,
    signal: AbortSignal.timeout(300_000),
  });

  if (res.status === 524) {
    throw new Error(
      'Timeout 524 do Cloudflare: seu Colab ainda está na versão v1 do notebook. Reabra o link do Notebook atualizado no Colab e aperte Ctrl+F9 (a v2 usa fila assíncrona sem limite de 100s!).'
    );
  }

  if (!res.ok) {
    const errTxt = await res.text().catch(() => res.statusText);
    const cleanErr = errTxt.includes('<html') ? `HTTP ${res.status} (timeout/proxy)` : errTxt.slice(0, 220);
    throw new Error(`Motor Colab GPU (${res.status}): ${cleanErr}`);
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

/**
 * Generates bespoke 1:1 AI album cover art directly on the user's Colab L4/T4 GPU
 * using SDXL-Turbo (free & unlimited fallback when Nano Banana is on Free Tier).
 */
export async function generateCoverWithColab(
  settings: AppSettings,
  params: {
    title: string;
    description: string;
    genres: string[];
    isStory?: boolean;
    visualTheme?: string;
  }
): Promise<{ buffer: Buffer; ext: 'jpg' | 'png' } | null> {
  const base = normalizeColabBaseUrl(settings.colabUrl || '');
  if (!base || !settings.autoCoverArt) return null;

  const prompt = [
    'Stunning square music album cover artwork, cinematic lighting, ultra detailed digital painting, NO text, NO letters, NO words, NO watermark',
    params.isStory
      ? `magical emotional storybook scene for "${params.title}", ${params.visualTheme || 'warm golden hour and twilight atmosphere'}`
      : `atmospheric artistic scene inspired by "${params.title}", ${params.genres.join(', ')}`,
    params.description ? params.description.slice(0, 140) : '',
  ]
    .filter(Boolean)
    .join(', ');

  try {
    const res = await fetch(`${base}/cover`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt }),
      signal: AbortSignal.timeout(60_000),
    });
    if (!res.ok) return null;
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('image/')) return null;
    const buffer = Buffer.from(await res.arrayBuffer());
    if (buffer.length < 1024) return null;
    return {
      buffer,
      ext: contentType.includes('png') ? 'png' : 'jpg',
    };
  } catch (err) {
    console.warn('[StudioWave] Colab cover fallback:', (err as Error).message);
    return null;
  }
}
