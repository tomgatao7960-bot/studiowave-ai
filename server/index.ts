import 'dotenv/config';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import cors from 'cors';
import { v4 as uuidv4 } from 'uuid';
import {
  addTrack,
  deleteTrack,
  ensureStorageDirs,
  getEffectiveProvider,
  getLocalAudioPath,
  loadSettings,
  loadTracks,
  saveAudioFile,
  saveCoverFile,
  saveSettings,
  STORAGE_DIR,
  toPublicSettings,
  updateTrack,
} from './store.js';
import {
  buildOptimizedMusicPrompt,
  DEFAULT_VOICE,
  enforceMaxDurationLyrics,
  estimateSyncedLyrics,
  HARD_MAX_DURATION_SEC,
} from './promptBuilder.js';
import {
  extractWaveformFromAudioBuffer,
  generateStudioCoverSvg,
  synthesizeDemoTrack,
} from './audioSynth.js';
import {
  extendOrEditWithLyria,
  generateAlbumCoverWithNanoBanana,
  generateAutoConcept,
  generateLyricsFromBrief,
  generateLyricVariations,
  generateMusicWithLyria,
  isFreeTierQuotaError,
  planStorySaga,
  testGeminiConnection,
  transcribeAndSyncLyrics,
} from './geminiEngine.js';
import {
  generateCoverWithColab,
  generateWithColabAceStep,
  generateWithCustomEndpoint,
  generateWithElevenLabs,
  generateWithSunoCompatible,
  testColabConnection,
} from './externalEngines.js';
import {
  buildHeartMulaStyleTags,
  generateMusicWithHeartMuLa,
  normalizeLyricsForHeartMula,
} from './heartMulaEngine.js';
import {
  cleanUserPastedLyrics,
  detectAlreadyStructuredLyrics,
  mapLanguageToIsoCode,
  replaceRezaWithOracao,
} from './lyricsPronunciation.js';
import { embedCoverAndMetadataIntoMp3 } from './mp3Tagger.js';
import {
  AppSettings,
  AudioFormat,
  GenerateMusicPayload,
  GenerationJob,
  SagaChapterPlan,
  Track,
  VoiceConfig,
} from './types.js';

ensureStorageDirs();

const app = express();
const PORT = Number(process.env.PORT || 3001);

app.use(cors());
app.use(express.json({ limit: '25mb' }));
app.use('/storage', express.static(STORAGE_DIR));

// In-memory live generation job registry
const jobs = new Map<string, GenerationJob>();

function updateJob(id: string, patch: Partial<GenerationJob>) {
  const existing = jobs.get(id);
  if (existing) {
    jobs.set(id, { ...existing, ...patch });
  }
}

async function runGenerationPipeline(jobId: string, payload: GenerateMusicPayload) {
  const settings = loadSettings();
  const effectiveProvider = getEffectiveProvider(settings);

  try {
    let title = payload.title?.trim() || '';
    let description = payload.prompt?.trim() || payload.storyText?.trim() || '';
    let lyrics = payload.lyrics?.trim() || '';
    let genres = payload.genres && payload.genres.length > 0 ? payload.genres : [];
    let instruments = payload.instruments && payload.instruments.length > 0 ? payload.instruments : [];
    let voice: VoiceConfig = { ...DEFAULT_VOICE, ...(payload.voice || {}) };
    const instrumentalOnly = Boolean(payload.instrumentalOnly);
    let negativePrompt = payload.negativePrompt?.trim() || '';

    // STEP 1: Concept & Lyrics
    if (payload.mode === 'auto') {
      updateJob(jobId, {
        status: 'writing-lyrics',
        progress: 18,
        stageLabel: 'Criando conceito criativo, melodia e letra profissional...',
      });
      const concept = await generateAutoConcept(settings, voice.language, description || undefined);
      title = title || concept.title;
      description = description || concept.description;
      genres = genres.length > 0 ? genres : concept.genres;
      instruments = instruments.length > 0 ? instruments : concept.instruments;
      voice = { ...concept.voice, ...(payload.voice || {}) };
      negativePrompt = negativePrompt || concept.negativePrompt;
      lyrics = lyrics || concept.lyrics;
      updateJob(jobId, { title });
    } else if (!instrumentalOnly && !lyrics) {
      const fidelity = payload.storyFidelity || 'faithful';
      const shouldKeepExact =
        payload.mode === 'story' &&
        description.length > 0 &&
        (fidelity === 'exact' || (fidelity === 'faithful' && detectAlreadyStructuredLyrics(description)));

      if (shouldKeepExact) {
        updateJob(jobId, {
          status: 'writing-lyrics',
          progress: 22,
          stageLabel: 'Mantendo sua letra exatamente como enviada (sem reescrever)...',
        });
        const cleaned = cleanUserPastedLyrics(description);
        title = title || cleaned.title || description.split(/[,.!?\n]/)[0].trim().slice(0, 38) || 'História Cantada';
        lyrics = cleaned.lyrics;
        updateJob(jobId, { title });
      } else {
        updateJob(jobId, {
          status: 'writing-lyrics',
          progress: 22,
          stageLabel:
            payload.mode === 'story'
              ? 'Adaptando sua história preservando suas palavras e sentido original...'
              : 'Escrevendo letra estruturada com metatags musicais...',
        });
        const generated = await generateLyricsFromBrief(settings, {
          prompt: description || title || 'Canção autoral inspiradora',
          genres,
          instruments,
          voice,
          isStory: payload.mode === 'story',
          storyTone: payload.storyTone,
          storyFidelity: fidelity,
        });
        title = title || generated.title;
        lyrics = generated.lyrics;
        updateJob(jobId, { title });
      }
    } else {
      title = title || (description ? description.slice(0, 38) : 'Faixa StudioWave AI');
      updateJob(jobId, { title });
    }

    if (genres.length === 0) genres = ['MPB', 'Acústico/Unplugged'];
    if (instruments.length === 0) {
      instruments = ['Violão de Aço', 'Piano de Cauda', 'Baixo Elétrico', 'Bateria Acústica'];
    }

    // Always replace "reza/rezar" with "oração/orar" across lyrics & title
    if (lyrics) lyrics = replaceRezaWithOracao(lyrics);
    if (title) title = replaceRezaWithOracao(title);

    const engineMaxSec = effectiveProvider === 'colab-gpu' ? HARD_MAX_DURATION_SEC : 300;
    const cappedDurationHint = Math.max(
      30,
      Math.min(engineMaxSec, Number(payload.durationHint || 300))
    );

    // Strictly trim/bar excess lyrics beyond the selected timer so the audio engine NEVER blocks!
    // Colab GPU L4 supports up to 10:00 (~4600 chars); Lyria 4 up to 5:00 (~2400 chars); HeartMuLa <= 900 chars.
    const charCeiling =
      effectiveProvider === 'colab-gpu'
        ? 4600
        : effectiveProvider === 'gemini'
        ? 2400
        : 900;
    if (!instrumentalOnly && lyrics) {
      const guarded = enforceMaxDurationLyrics(lyrics, cappedDurationHint, charCeiling);
      if (guarded.wasTrimmed) {
        lyrics = guarded.trimmedLyrics;
        console.log(
          `[StudioWave] Temporizador (${cappedDurationHint}s): barrou ${guarded.droppedLines} linha(s) excedente(s) da letra para evitar bloqueio do motor.`
        );
      }
    }

    const technicalPrompt = buildOptimizedMusicPrompt({
      title,
      description,
      lyrics,
      genres,
      instruments,
      voice,
      instrumentalOnly,
      negativePrompt,
      isStory: payload.mode === 'story',
      storyTone: payload.storyTone,
      storyArrangement: payload.storyArrangement,
      sagaTitle: payload.sagaTitle,
      chapterNumber: payload.chapterNumber,
      totalChapters: payload.totalChapters,
      durationHint: cappedDurationHint,
    });

    // STEP 2: Audio Generation
    updateJob(jobId, {
      status: 'generating-audio',
      progress: 45,
      stageLabel:
        effectiveProvider === 'colab-gpu'
          ? `Compondo música completa (${Math.round(cappedDurationHint / 60)} min) na GPU do Colab (ACE-Step v1.5)...`
          : effectiveProvider === 'heartmula' || effectiveProvider === 'heartmula-v2'
          ? `Compondo música completa com voz humana cantando (${
              effectiveProvider === 'heartmula-v2' ? 'HeartMuLa WAV Servidor 2' : 'HeartMuLa AI Oficial'
            })...`
          : effectiveProvider === 'gemini'
          ? `Compondo áudio estéreo e voz humana realista (${settings.lyriaModel})...`
          : effectiveProvider === 'demo'
          ? 'Sintetizando prévia estéreo de estúdio (Modo Demonstração)...'
          : `Gerando áudio completo via ${effectiveProvider}...`,
    });

    const trackId = uuidv4();
    let audioBuffer: Buffer;
    let audioFormat: AudioFormat = payload.audioFormat || settings.preferredAudioFormat || 'mp3';
    let duration = 26;
    let waveform: number[] = [];
    let interactionId: string | undefined;
    let modelUsed = 'studiowave-demo-synth';
    let actualProvider = effectiveProvider;

    if (effectiveProvider === 'colab-gpu') {
      const styleTags = buildHeartMulaStyleTags({
        genres,
        instruments,
        voice,
        instrumentalOnly,
        description,
        lyrics,
        isStory: payload.mode === 'story',
        storyTone: payload.storyTone,
        storyArrangement: payload.storyArrangement,
        durationSec: cappedDurationHint,
      });
      const cleanLyrics = normalizeLyricsForHeartMula(
        lyrics,
        instrumentalOnly,
        payload.mode === 'story' ? payload.storyArrangement || 'cinematic' : undefined,
        voice.language
      );
      const colabRes = await generateWithColabAceStep(
        settings,
        {
          styleTags,
          lyrics: cleanLyrics,
          durationSec: cappedDurationHint,
          instrumentalOnly,
          format: audioFormat,
          vocalLanguage: mapLanguageToIsoCode(voice.language),
        },
        (stageLabel, progress) =>
          updateJob(jobId, { stageLabel, ...(progress !== undefined ? { progress } : {}) })
      );
      audioBuffer = colabRes.audioBuffer;
      audioFormat = colabRes.format;
      duration = colabRes.estimatedDuration;
      modelUsed = colabRes.modelUsed;
      waveform = extractWaveformFromAudioBuffer(audioBuffer, 96);
    } else if (effectiveProvider === 'heartmula' || effectiveProvider === 'heartmula-v2') {
      const hm = await generateMusicWithHeartMuLa(
        {
          genres,
          instruments,
          voice,
          instrumentalOnly,
          description,
          lyrics,
          isStory: payload.mode === 'story',
          storyTone: payload.storyTone,
          storyArrangement: payload.storyArrangement,
          durationSec: cappedDurationHint,
        },
        (stageLabel) => updateJob(jobId, { progress: 62, stageLabel }),
        effectiveProvider === 'heartmula-v2' ? 'mirror' : 'official',
        settings.hfToken
      );
      audioBuffer = hm.audioBuffer;
      audioFormat = hm.format;
      duration = hm.estimatedDuration;
      modelUsed = hm.modelUsed;
      waveform = extractWaveformFromAudioBuffer(audioBuffer, 96);
    } else if (effectiveProvider === 'gemini') {
      try {
        const lyriaRes = await generateMusicWithLyria(settings, technicalPrompt, audioFormat);
        audioBuffer = lyriaRes.audioBuffer;
        audioFormat = lyriaRes.format;
        duration = lyriaRes.estimatedDuration;
        interactionId = lyriaRes.interactionId;
        modelUsed = settings.lyriaModel;
        waveform = extractWaveformFromAudioBuffer(audioBuffer, 96);
      } catch (lyriaErr) {
        if (!isFreeTierQuotaError(lyriaErr)) {
          throw lyriaErr;
        }
        // Seamless REAL SINGING fallback when Gemini key is Free Tier (Lyria limit: 0):
        // Uses HeartMuLa AI (real singing vocals + real instruments obeying every command, 100% FREE!)
        updateJob(jobId, {
          status: 'generating-audio',
          progress: 56,
          stageLabel:
            'Lyria 4 exige Paid Tier — gerando música CANTADA real via HeartMuLa AI (Grátis)...',
        });
        const hm = await generateMusicWithHeartMuLa(
          {
            genres,
            instruments,
            voice,
            instrumentalOnly,
            description,
            lyrics,
            isStory: payload.mode === 'story',
            storyTone: payload.storyTone,
            durationSec: cappedDurationHint,
          },
          (stageLabel) => updateJob(jobId, { progress: 68, stageLabel })
        );
        audioBuffer = hm.audioBuffer;
        audioFormat = hm.format;
        duration = hm.estimatedDuration;
        modelUsed = hm.modelUsed;
        actualProvider = 'heartmula';
        waveform = extractWaveformFromAudioBuffer(audioBuffer, 96);
      }
    } else if (effectiveProvider === 'elevenlabs') {
      const elRes = await generateWithElevenLabs(settings, technicalPrompt, Math.min(300, cappedDurationHint) * 1000);
      audioBuffer = elRes.audioBuffer;
      audioFormat = elRes.format;
      duration = elRes.estimatedDuration;
      modelUsed = elRes.modelUsed;
      waveform = extractWaveformFromAudioBuffer(audioBuffer, 96);
    } else if (effectiveProvider === 'suno-compatible') {
      const sRes = await generateWithSunoCompatible(settings, {
        title,
        lyrics,
        genres,
        technicalPrompt,
        instrumentalOnly,
      });
      audioBuffer = sRes.audioBuffer;
      audioFormat = sRes.format;
      duration = sRes.estimatedDuration;
      modelUsed = sRes.modelUsed;
      waveform = extractWaveformFromAudioBuffer(audioBuffer, 96);
    } else if (effectiveProvider === 'custom') {
      const cRes = await generateWithCustomEndpoint(settings, {
        title,
        description,
        lyrics,
        genres,
        instruments,
        voice,
        instrumentalOnly,
        negativePrompt,
        technicalPrompt,
      });
      audioBuffer = cRes.audioBuffer;
      audioFormat = cRes.format;
      duration = cRes.estimatedDuration;
      modelUsed = cRes.modelUsed;
      waveform = extractWaveformFromAudioBuffer(audioBuffer, 96);
    } else {
      // Demo Mode — Rich real playable stereo WAV music preview
      await new Promise((r) => setTimeout(r, 950));
      const demo = synthesizeDemoTrack({
        title,
        genres,
        instruments,
        emotion: voice.emotion,
        durationSec: payload.mode === 'story' ? 30 : 24,
      });
      audioBuffer = demo.wavBuffer;
      audioFormat = 'wav';
      duration = demo.duration;
      waveform = demo.waveform;
      modelUsed = 'demo-stereo-synth';
    }

    const audioUrl = saveAudioFile(trackId, audioBuffer, audioFormat);

    // STEP 3: Album Cover Art (Nano Banana -> Colab GPU SDXL-Turbo -> Studio SVG)
    updateJob(jobId, {
      status: 'generating-cover',
      progress: 89,
      stageLabel: settings.autoCoverArt
        ? 'Criando arte de capa com IA (Nano Banana / Colab GPU)...'
        : 'Renderizando capa de estúdio...',
    });

    let coverUrl: string;
    let aiCover: { buffer: Buffer; ext: 'png' | 'jpg' | 'webp' } | null = null;

    if (settings.autoCoverArt) {
      // 1. Try Google Gemini Nano Banana whenever a Gemini key is configured (even on Colab GPU!)
      if (settings.geminiApiKey) {
        aiCover = await generateAlbumCoverWithNanoBanana(settings, {
          title,
          description,
          genres,
          isStory: payload.mode === 'story',
          visualTheme: payload.storyTone,
        });
      }
      // 2. If Nano Banana is unavailable (e.g. Free Tier limit: 0), paint cover on Colab L4/T4 GPU (SDXL-Turbo)!
      if (!aiCover && settings.colabUrl) {
        aiCover = await generateCoverWithColab(settings, {
          title,
          description,
          genres,
          isStory: payload.mode === 'story',
          visualTheme: payload.storyTone,
        });
      }
    }

    if (aiCover) {
      coverUrl = saveCoverFile(trackId, aiCover.buffer, aiCover.ext);
    } else {
      const svgBuf = generateStudioCoverSvg({
        title,
        genres,
        isStory: payload.mode === 'story',
        chapterNumber: payload.chapterNumber,
      });
      coverUrl = saveCoverFile(trackId, svgBuf, 'svg');
    }

    // STEP 4: Synced Lyrics
    let syncedLyrics = estimateSyncedLyrics(lyrics, duration);
    let lyricsSyncSource: 'estimated' | 'ai-transcribed' = 'estimated';

    if (
      effectiveProvider === 'gemini' &&
      settings.autoAiSyncLyrics &&
      !instrumentalOnly &&
      lyrics.trim().length > 0
    ) {
      updateJob(jobId, {
        status: 'syncing-lyrics',
        progress: 90,
        stageLabel: 'Sincronizando letra palavra por palavra com IA...',
      });
      const localPath = getLocalAudioPath(audioUrl);
      if (localPath) {
        syncedLyrics = await transcribeAndSyncLyrics(
          settings,
          localPath,
          audioFormat === 'wav' ? 'audio/wav' : 'audio/mpeg',
          lyrics,
          duration
        );
        lyricsSyncSource = 'ai-transcribed';
      }
    }

    const newTrack: Track = {
      id: trackId,
      title,
      description: description || `Música original em ${genres.join(' + ')}`,
      lyrics: instrumentalOnly ? '[Instrumental]' : lyrics,
      syncedLyrics: instrumentalOnly ? [] : syncedLyrics,
      lyricsSyncSource,
      genres,
      instruments,
      voice,
      instrumentalOnly,
      negativePrompt,
      technicalPrompt,
      duration,
      audioUrl,
      audioFormat,
      coverUrl,
      waveform,
      favorite: false,
      createdAt: new Date().toISOString(),
      provider: actualProvider,
      modelUsed,
      interactionId,
      isStory: payload.mode === 'story',
      storyMode: payload.storyMode,
      sagaId: payload.sagaId,
      sagaTitle: payload.sagaTitle,
      chapterNumber: payload.chapterNumber,
      totalChapters: payload.totalChapters,
      storyTone: payload.storyTone,
      storyArrangement: payload.storyArrangement,
      originalStory: payload.storyText,
    };

    addTrack(newTrack);

    // If MP3, embed album cover (APIC), title, genre & lyrics directly inside the stored MP3 file!
    if (audioFormat === 'mp3') {
      const storedAudioPath = getLocalAudioPath(audioUrl);
      if (storedAudioPath) {
        try {
          const tagged = embedCoverAndMetadataIntoMp3(fs.readFileSync(storedAudioPath), newTrack);
          fs.writeFileSync(storedAudioPath, tagged);
        } catch (tagErr) {
          console.warn('[StudioWave] ID3 tagger aviso:', (tagErr as Error).message);
        }
      }
    }

    updateJob(jobId, {
      status: 'completed',
      progress: 100,
      stageLabel: 'Música pronta no estúdio!',
      trackId: newTrack.id,
      track: newTrack,
    });
  } catch (err) {
    console.error('[StudioWave] Generation error:', err);
    updateJob(jobId, {
      status: 'failed',
      progress: 100,
      stageLabel: 'Erro na geração',
      error: (err as Error).message || 'Erro desconhecido ao gerar música.',
    });
  }
}

// ======================================================
// API ROUTES
// ======================================================

app.get('/api/health', (_req, res) => {
  const settings = loadSettings();
  res.json({
    ok: true,
    name: 'StudioWave AI API',
    effectiveProvider: getEffectiveProvider(settings),
    lyriaModel: settings.lyriaModel,
    tracksCount: loadTracks().length,
  });
});

app.get('/api/network-info', (_req, res) => {
  const nets = os.networkInterfaces();
  const ips: string[] = [];
  for (const entries of Object.values(nets)) {
    for (const info of entries || []) {
      if (info.family === 'IPv4' && !info.internal) {
        ips.push(info.address);
      }
    }
  }
  res.json({
    port: PORT,
    localUrl: `http://localhost:${PORT}`,
    networkUrls: ips.map((ip) => `http://${ip}:${PORT}`),
  });
});

// Settings
app.get('/api/settings', (_req, res) => {
  res.json(toPublicSettings(loadSettings()));
});

app.put('/api/settings', (req, res) => {
  const body = req.body as Partial<AppSettings>;
  const clean: Partial<AppSettings> = {};
  if (body.provider) clean.provider = body.provider;
  if (body.lyriaModel) clean.lyriaModel = body.lyriaModel;
  if (body.preferredAudioFormat) clean.preferredAudioFormat = body.preferredAudioFormat;
  if (typeof body.autoCoverArt === 'boolean') clean.autoCoverArt = body.autoCoverArt;
  if (typeof body.autoAiSyncLyrics === 'boolean') clean.autoAiSyncLyrics = body.autoAiSyncLyrics;
  if (typeof body.geminiApiKey === 'string' && body.geminiApiKey.trim()) clean.geminiApiKey = body.geminiApiKey.trim();
  if (typeof body.hfToken === 'string' && body.hfToken.trim()) clean.hfToken = body.hfToken.trim();
  if (typeof body.colabUrl === 'string') clean.colabUrl = body.colabUrl.trim();
  if (typeof body.elevenLabsApiKey === 'string' && body.elevenLabsApiKey.trim())
    clean.elevenLabsApiKey = body.elevenLabsApiKey.trim();
  if (typeof body.sunoApiUrl === 'string') clean.sunoApiUrl = body.sunoApiUrl.trim();
  if (typeof body.sunoApiKey === 'string' && body.sunoApiKey.trim()) clean.sunoApiKey = body.sunoApiKey.trim();
  if (typeof body.customEndpointUrl === 'string') clean.customEndpointUrl = body.customEndpointUrl.trim();
  if (typeof body.customEndpointKey === 'string' && body.customEndpointKey.trim())
    clean.customEndpointKey = body.customEndpointKey.trim();

  // Explicit clear flags
  if ((req.body as { clearGeminiKey?: boolean }).clearGeminiKey) clean.geminiApiKey = '';

  const saved = saveSettings(clean);
  res.json(toPublicSettings(saved));
});

app.post('/api/settings/test-gemini', async (req, res) => {
  try {
    const settings = loadSettings();
    const keyToTest = (req.body?.geminiApiKey as string | undefined)?.trim() || settings.geminiApiKey;
    const result = await testGeminiConnection(keyToTest);
    res.json(result);
  } catch (err) {
    res.status(500).json({ ok: false, message: (err as Error).message || 'Erro ao testar chave Gemini.' });
  }
});

app.post('/api/settings/test-colab', async (req, res) => {
  try {
    const settings = loadSettings();
    const urlToTest = (req.body?.colabUrl as string | undefined)?.trim() || settings.colabUrl;
    const result = await testColabConnection(urlToTest);
    res.json(result);
  } catch (err) {
    res.status(500).json({ ok: false, message: (err as Error).message || 'Erro ao testar conexão com o Colab.' });
  }
});

// Creative Helpers: Surprise Me, Lyrics Generator, Story Saga Planner
app.post('/api/surprise', async (req, res) => {
  try {
    const settings = loadSettings();
    const language = (req.body?.language as string) || 'Português (Brasil)';
    const moodHint = (req.body?.moodHint as string) || undefined;
    const concept = await generateAutoConcept(settings, language, moodHint);
    res.json(concept);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Erro ao gerar ideia criativa.' });
  }
});

app.post('/api/lyrics/generate', async (req, res) => {
  try {
    const settings = loadSettings();
    const result = await generateLyricsFromBrief(settings, {
      prompt: req.body?.prompt || '',
      genres: req.body?.genres || [],
      instruments: req.body?.instruments || [],
      voice: { ...DEFAULT_VOICE, ...(req.body?.voice || {}) },
      isStory: Boolean(req.body?.isStory),
      storyTone: req.body?.storyTone,
      storyFidelity: req.body?.storyFidelity || 'faithful',
    });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Erro ao gerar letra.' });
  }
});

app.post('/api/story/lyrics-variations', async (req, res) => {
  try {
    const settings = loadSettings();
    const variations = await generateLyricVariations(settings, {
      storyExcerpt: req.body?.storyExcerpt || req.body?.storyText || '',
      genres: req.body?.genres || [],
      instruments: req.body?.instruments || [],
      voice: { ...DEFAULT_VOICE, ...(req.body?.voice || {}) },
      storyTone: req.body?.storyTone,
      storyFidelity: req.body?.storyFidelity || 'faithful',
      count: Number(req.body?.count || 3),
      existingTitles: Array.isArray(req.body?.existingTitles) ? req.body.existingTitles : [],
    });
    res.json({ variations });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Erro ao gerar opções de letra.' });
  }
});

app.post('/api/story/plan-saga', async (req, res) => {
  try {
    const settings = loadSettings();
    const plan = await planStorySaga(settings, {
      storyText: req.body?.storyText || '',
      storyTone: req.body?.storyTone || 'Emocionante / Cinematográfico',
      chapterCount: Number(req.body?.chapterCount || 3),
      genres: req.body?.genres || [],
      instruments: req.body?.instruments || [],
      voice: { ...DEFAULT_VOICE, ...(req.body?.voice || {}) },
    });
    res.json(plan);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Erro ao planejar saga.' });
  }
});

// Start Single Track Generation (Auto, Custom, or Story Single)
app.post('/api/generate', (req, res) => {
  const payload = req.body as GenerateMusicPayload;
  const jobId = uuidv4();
  const job: GenerationJob = {
    id: jobId,
    status: 'queued',
    progress: 6,
    stageLabel: 'Preparando estúdio e fila de produção...',
    title: payload.title || (payload.mode === 'auto' ? 'Nova Música Automática' : 'Compondo faixa...'),
    createdAt: new Date().toISOString(),
    sagaId: payload.sagaId,
    chapterNumber: payload.chapterNumber,
    totalChapters: payload.totalChapters,
  };
  jobs.set(jobId, job);

  // Fire and forget async pipeline
  void runGenerationPipeline(jobId, payload);
  res.status(202).json(job);
});

// Start Full Story Saga Generation (multiple chapters sequentially preserving Musical DNA)
app.post('/api/story/generate-saga', (req, res) => {
  const {
    sagaTitle,
    storyText,
    storyTone,
    storyArrangement,
    genres,
    instruments,
    voice,
    negativePrompt,
    chapters,
    durationHint,
  } = req.body as {
    sagaTitle: string;
    storyText: string;
    storyTone: string;
    storyArrangement?: 'cinematic' | 'intimate' | 'groove';
    genres: string[];
    instruments: string[];
    voice: Partial<VoiceConfig>;
    negativePrompt?: string;
    chapters: SagaChapterPlan[];
    durationHint?: number;
  };

  if (!Array.isArray(chapters) || chapters.length === 0) {
    res.status(400).json({ error: 'Forneça ao menos um capítulo para gerar a saga.' });
    return;
  }

  const sagaId = uuidv4();
  const createdJobs: GenerationJob[] = chapters.map((ch) => {
    const jobId = uuidv4();
    const job: GenerationJob = {
      id: jobId,
      status: 'queued',
      progress: 4,
      stageLabel: `Aguardando na fila (Capítulo ${ch.chapterNumber}/${chapters.length})...`,
      title: ch.title,
      createdAt: new Date().toISOString(),
      sagaId,
      chapterNumber: ch.chapterNumber,
      totalChapters: chapters.length,
    };
    jobs.set(jobId, job);
    return job;
  });

  // Execute chapters sequentially so they finish in order and never hit rate spikes
  void (async () => {
    for (let i = 0; i < chapters.length; i++) {
      const ch = chapters[i];
      const job = createdJobs[i];
      await runGenerationPipeline(job.id, {
        mode: 'story',
        storyMode: 'saga',
        sagaId,
        sagaTitle,
        chapterNumber: ch.chapterNumber,
        totalChapters: chapters.length,
        title: ch.title,
        prompt: `${ch.summary}. Arco emocional: ${ch.emotionalArc}.`,
        storyText,
        storyTone,
        storyArrangement,
        lyrics: ch.lyrics,
        genres,
        instruments,
        voice,
        negativePrompt,
        durationHint: Math.max(30, Math.min(HARD_MAX_DURATION_SEC, Number(durationHint || 300))),
      });
    }
  })();

  res.status(202).json({ sagaId, jobs: createdJobs });
});

// Poll Jobs
app.get('/api/jobs', (_req, res) => {
  const list = Array.from(jobs.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  res.json(list.slice(0, 20));
});

app.get('/api/jobs/:id', (req, res) => {
  const job = jobs.get(req.params.id);
  if (!job) {
    res.status(404).json({ error: 'Job não encontrado' });
    return;
  }
  res.json(job);
});

// Library CRUD
app.get('/api/tracks', (_req, res) => {
  res.json(loadTracks());
});

app.patch('/api/tracks/:id', (req, res) => {
  const patch: Partial<Track> = {};
  if (typeof req.body?.favorite === 'boolean') patch.favorite = req.body.favorite;
  if (typeof req.body?.title === 'string' && req.body.title.trim()) patch.title = req.body.title.trim();
  const updated = updateTrack(req.params.id, patch);
  if (!updated) {
    res.status(404).json({ error: 'Música não encontrada' });
    return;
  }
  res.json(updated);
});

app.delete('/api/tracks/:id', (req, res) => {
  const ok = deleteTrack(req.params.id);
  if (!ok) {
    res.status(404).json({ error: 'Música não encontrada' });
    return;
  }
  res.json({ ok: true });
});

// Extend or Edit Track (Multi-turn Lyria 4 or Demo continuation)
app.post('/api/tracks/:id/extend', (req, res) => {
  const tracks = loadTracks();
  const source = tracks.find((t) => t.id === req.params.id);
  if (!source) {
    res.status(404).json({ error: 'Música original não encontrada.' });
    return;
  }

  const mode: 'extend' | 'edit' = req.body?.action === 'edit' ? 'edit' : 'extend';
  const instruction = (req.body?.instruction as string)?.trim() || '';
  const extraLyrics = (req.body?.extraLyrics as string)?.trim() || '';
  const jobId = uuidv4();

  const newTitle =
    mode === 'extend'
      ? `${source.title} (Versão Estendida)`
      : `${source.title} (Edição Studio)`;

  const job: GenerationJob = {
    id: jobId,
    status: 'generating-audio',
    progress: 25,
    stageLabel:
      mode === 'extend'
        ? 'Estendendo melodia, arranjo e voz mantendo a identidade original...'
        : 'Aplicando edição cirúrgica no trecho solicitado...',
    title: newTitle,
    createdAt: new Date().toISOString(),
  };
  jobs.set(jobId, job);

  void (async () => {
    const settings = loadSettings();
    const effectiveProvider = getEffectiveProvider(settings);
    try {
      const trackId = uuidv4();
      let audioBuffer: Buffer;
      let audioFormat: AudioFormat = source.audioFormat;
      let duration = source.duration;
      let waveform = source.waveform;
      let interactionId = source.interactionId;
      let modelUsed = source.modelUsed;

      const rawCombinedLyrics =
        mode === 'extend' && extraLyrics
          ? `${source.lyrics}\n\n[Continuação]\n${extraLyrics}`
          : source.lyrics;
      const combinedLyrics = source.instrumentalOnly
        ? rawCombinedLyrics
        : enforceMaxDurationLyrics(rawCombinedLyrics, HARD_MAX_DURATION_SEC).trimmedLyrics;

      const lyriaDirective =
        mode === 'extend'
          ? `Extend this exact song seamlessly from the end, adding ~60 seconds with the exact same vocalist, timbre, instruments, and groove. ${
              instruction || 'Build an emotional final chorus and rich instrumental outro.'
            }${extraLyrics ? `\nContinue singing these lyrics:\n${extraLyrics}` : ''}`
          : `Edit this song preserving everything else identically: ${
              instruction || 'Enhance the chorus vocal emotion and add a richer instrumental solo.'
            }`;

      if (effectiveProvider === 'colab-gpu') {
        const targetSec =
          mode === 'extend'
            ? Math.min(HARD_MAX_DURATION_SEC, source.duration + 60)
            : Math.min(HARD_MAX_DURATION_SEC, source.duration);
        const styleTags = buildHeartMulaStyleTags({
          genres: source.genres,
          instruments: source.instruments,
          voice: source.voice,
          instrumentalOnly: source.instrumentalOnly,
          description: `${source.description}. ${instruction}`,
          lyrics: combinedLyrics,
          isStory: source.isStory,
          storyTone: source.storyTone,
          storyArrangement: source.storyArrangement,
          durationSec: targetSec,
        });
        const colabRes = await generateWithColabAceStep(
          settings,
          {
            styleTags,
            lyrics: normalizeLyricsForHeartMula(
              combinedLyrics,
              source.instrumentalOnly,
              source.isStory ? source.storyArrangement || 'cinematic' : undefined,
              source.voice.language
            ),
            durationSec: targetSec,
            instrumentalOnly: source.instrumentalOnly,
            format: settings.preferredAudioFormat,
            vocalLanguage: mapLanguageToIsoCode(source.voice.language),
          },
          (stageLabel, progress) =>
            updateJob(jobId, { stageLabel, ...(progress !== undefined ? { progress } : {}) })
        );
        audioBuffer = colabRes.audioBuffer;
        audioFormat = colabRes.format;
        duration = colabRes.estimatedDuration;
        modelUsed = colabRes.modelUsed;
        waveform = extractWaveformFromAudioBuffer(audioBuffer, 96);
      } else if (effectiveProvider === 'heartmula' || effectiveProvider === 'heartmula-v2') {
        const hm = await generateMusicWithHeartMuLa(
          {
            genres: source.genres,
            instruments: source.instruments,
            voice: source.voice,
            instrumentalOnly: source.instrumentalOnly,
            description: `${source.description}. ${instruction}`,
            lyrics: combinedLyrics,
            isStory: source.isStory,
            storyTone: source.storyTone,
            storyArrangement: source.storyArrangement,
            durationSec: mode === 'extend' ? Math.min(300, source.duration + 45) : source.duration,
          },
          (stageLabel) => updateJob(jobId, { progress: 60, stageLabel }),
          effectiveProvider === 'heartmula-v2' ? 'mirror' : 'official',
          settings.hfToken
        );
        audioBuffer = hm.audioBuffer;
        audioFormat = hm.format;
        duration = hm.estimatedDuration;
        modelUsed = hm.modelUsed;
        waveform = extractWaveformFromAudioBuffer(audioBuffer, 96);
      } else if (effectiveProvider === 'gemini' && source.interactionId) {
        try {
          const resAudio = await extendOrEditWithLyria(
            settings,
            source.interactionId,
            lyriaDirective,
            settings.preferredAudioFormat
          );
          audioBuffer = resAudio.audioBuffer;
          audioFormat = resAudio.format;
          duration = resAudio.estimatedDuration;
          interactionId = resAudio.interactionId;
          modelUsed = 'lyria-4';
          waveform = extractWaveformFromAudioBuffer(audioBuffer, 96);
        } catch (err) {
          if (!isFreeTierQuotaError(err)) throw err;
          const hm = await generateMusicWithHeartMuLa({
            genres: source.genres,
            instruments: source.instruments,
            voice: source.voice,
            instrumentalOnly: source.instrumentalOnly,
            description: `${source.description}. ${instruction}`,
            lyrics: combinedLyrics,
            isStory: source.isStory,
            storyTone: source.storyTone,
            durationSec: mode === 'extend' ? Math.min(210, source.duration + 45) : source.duration,
          });
          audioBuffer = hm.audioBuffer;
          audioFormat = hm.format;
          duration = hm.estimatedDuration;
          modelUsed = hm.modelUsed;
          waveform = extractWaveformFromAudioBuffer(audioBuffer, 96);
        }
      } else if (effectiveProvider === 'gemini') {
        try {
          const fallbackPrompt = `${source.technicalPrompt}\n\nDirective: ${lyriaDirective}`;
          const resAudio = await generateMusicWithLyria(settings, fallbackPrompt, settings.preferredAudioFormat);
          audioBuffer = resAudio.audioBuffer;
          audioFormat = resAudio.format;
          duration = resAudio.estimatedDuration;
          interactionId = resAudio.interactionId;
          modelUsed = settings.lyriaModel;
          waveform = extractWaveformFromAudioBuffer(audioBuffer, 96);
        } catch (err) {
          if (!isFreeTierQuotaError(err)) throw err;
          const hm = await generateMusicWithHeartMuLa({
            genres: source.genres,
            instruments: source.instruments,
            voice: source.voice,
            instrumentalOnly: source.instrumentalOnly,
            description: `${source.description}. ${instruction}`,
            lyrics: combinedLyrics,
            isStory: source.isStory,
            storyTone: source.storyTone,
            durationSec: mode === 'extend' ? Math.min(210, source.duration + 45) : source.duration,
          });
          audioBuffer = hm.audioBuffer;
          audioFormat = hm.format;
          duration = hm.estimatedDuration;
          modelUsed = hm.modelUsed;
          waveform = extractWaveformFromAudioBuffer(audioBuffer, 96);
        }
      } else {
        // Demo Mode extended stereo preview
        await new Promise((r) => setTimeout(r, 900));
        const demo = synthesizeDemoTrack({
          title: `${newTitle}-${Date.now()}`,
          genres: source.genres,
          instruments: source.instruments,
          emotion: Math.min(100, source.voice.emotion + 10),
          durationSec: mode === 'extend' ? Math.min(36, source.duration + 10) : source.duration,
        });
        audioBuffer = demo.wavBuffer;
        audioFormat = 'wav';
        duration = demo.duration;
        waveform = demo.waveform;
        modelUsed = 'demo-stereo-synth';
      }

      const audioUrl = saveAudioFile(trackId, audioBuffer, audioFormat);
      const coverSvg = generateStudioCoverSvg({
        title: newTitle,
        genres: source.genres,
        isStory: source.isStory,
        chapterNumber: source.chapterNumber,
      });
      const coverUrl =
        source.coverUrl && !source.coverUrl.endsWith('.svg')
          ? source.coverUrl
          : saveCoverFile(trackId, coverSvg, 'svg');

      const derivedTrack: Track = {
        ...source,
        id: trackId,
        title: newTitle,
        lyrics: combinedLyrics,
        syncedLyrics: estimateSyncedLyrics(combinedLyrics, duration),
        lyricsSyncSource: 'estimated',
        duration,
        audioUrl,
        audioFormat,
        coverUrl,
        waveform,
        favorite: false,
        createdAt: new Date().toISOString(),
        interactionId,
        modelUsed,
        parentTrackId: source.id,
        editHistory: [...(source.editHistory || []), `${mode === 'extend' ? 'Estendida' : 'Editada'}: ${instruction || 'Padrão'}`],
      };

      addTrack(derivedTrack);

      // Embed ID3v2.3 album cover & metadata on extended/edited MP3 files too
      if (audioFormat === 'mp3') {
        const storedAudioPath = getLocalAudioPath(audioUrl);
        if (storedAudioPath) {
          try {
            const tagged = embedCoverAndMetadataIntoMp3(fs.readFileSync(storedAudioPath), derivedTrack);
            fs.writeFileSync(storedAudioPath, tagged);
          } catch (tagErr) {
            console.warn('[StudioWave] ID3 tagger aviso (extend):', (tagErr as Error).message);
          }
        }
      }

      updateJob(jobId, {
        status: 'completed',
        progress: 100,
        stageLabel: mode === 'extend' ? 'Música estendida pronta!' : 'Edição aplicada com sucesso!',
        trackId: derivedTrack.id,
        track: derivedTrack,
      });
    } catch (err) {
      updateJob(jobId, {
        status: 'failed',
        progress: 100,
        stageLabel: 'Falha ao estender/editar música',
        error: (err as Error).message,
      });
    }
  })();

  res.status(202).json(job);
});

// On-Demand Exact AI Synced Lyrics (Gemini Transcribe 1)
app.post('/api/tracks/:id/sync-lyrics', async (req, res) => {
  try {
    const settings = loadSettings();
    const tracks = loadTracks();
    const track = tracks.find((t) => t.id === req.params.id);
    if (!track) {
      res.status(404).json({ error: 'Música não encontrada' });
      return;
    }

    const localPath = getLocalAudioPath(track.audioUrl);
    if (!localPath) {
      res.status(404).json({ error: 'Arquivo de áudio não encontrado no disco' });
      return;
    }

    const synced = await transcribeAndSyncLyrics(
      settings,
      localPath,
      track.audioFormat === 'wav' ? 'audio/wav' : 'audio/mpeg',
      track.lyrics,
      track.duration
    );

    const updated = updateTrack(track.id, {
      syncedLyrics: synced,
      lyricsSyncSource: settings.geminiApiKey ? 'ai-transcribed' : 'estimated',
    });

    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Erro ao sincronizar letra.' });
  }
});

// Download Audio Endpoint (serves exact stored file with clean filename)
app.get('/api/tracks/:id/download', (req, res) => {
  const tracks = loadTracks();
  const track = tracks.find((t) => t.id === req.params.id);
  if (!track) {
    res.status(404).json({ error: 'Música não encontrada' });
    return;
  }
  const localPath = getLocalAudioPath(track.audioUrl);
  if (!localPath) {
    res.status(404).json({ error: 'Arquivo de áudio não encontrado' });
    return;
  }
  const safeName = track.title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 60) || 'studiowave_track';

  if (track.audioFormat === 'mp3') {
    const rawMp3 = fs.readFileSync(localPath);
    const taggedMp3 = embedCoverAndMetadataIntoMp3(rawMp3, track);
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Content-Disposition', `attachment; filename="${safeName}.mp3"`);
    res.setHeader('Content-Length', String(taggedMp3.length));
    res.send(taggedMp3);
    return;
  }

  res.download(localPath, `${safeName}.${track.audioFormat}`);
});

// Serve built frontend in production
const distPath = path.join(process.cwd(), 'dist');
if (fs.existsSync(distPath)) {
  app.use(express.static(distPath));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(distPath, 'index.html'));
  });
}

app.listen(PORT, '0.0.0.0', () => {
  const settings = loadSettings();
  const nets = os.networkInterfaces();
  const lanIps: string[] = [];
  for (const entries of Object.values(nets)) {
    for (const info of entries || []) {
      if (info.family === 'IPv4' && !info.internal) lanIps.push(info.address);
    }
  }
  console.log(`\n🎵 StudioWave AI rodando em:`);
  console.log(`   Local (PC):     http://localhost:${PORT}`);
  if (lanIps.length > 0) {
    console.log(`   Celular (Wi-Fi): http://${lanIps[0]}:${PORT}`);
  }
  console.log(`   Motor ativo:    ${getEffectiveProvider(settings).toUpperCase()} (${settings.lyriaModel})`);
});
