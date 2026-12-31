import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import {
  AudioFormat,
  HarmonizeDiagnosis,
  HarmonizeIssue,
  HarmonizeProfile,
  Track,
} from './types.js';
import {
  applyPortuguesePhonetics,
  cleanUserPastedLyrics,
  replaceRezaWithOracao,
} from './lyricsPronunciation.js';

const execFileAsync = promisify(execFile);

let cachedFfmpegAvailable: boolean | null = null;

export async function isFfmpegAvailable(): Promise<boolean> {
  if (cachedFfmpegAvailable !== null) return cachedFfmpegAvailable;
  try {
    await execFileAsync('ffmpeg', ['-version'], { timeout: 5000 });
    cachedFfmpegAvailable = true;
  } catch {
    cachedFfmpegAvailable = false;
  }
  return cachedFfmpegAvailable;
}

export interface AudioMetrics {
  sampleRate?: number;
  channels?: number;
  durationSec?: number;
  meanVolumeDb?: number;
  maxVolumeDb?: number;
  hasFfmpeg: boolean;
}

/**
 * Probes real audio file loudness & technical metadata via ffmpeg/ffprobe.
 */
export async function analyzeAudioFileMetrics(localPath: string | null): Promise<AudioMetrics> {
  const hasFfmpeg = await isFfmpegAvailable();
  if (!hasFfmpeg || !localPath || !fs.existsSync(localPath)) {
    return { hasFfmpeg };
  }

  const metrics: AudioMetrics = { hasFfmpeg: true };

  try {
    const { stdout } = await execFileAsync(
      'ffprobe',
      [
        '-v',
        'error',
        '-select_streams',
        'a:0',
        '-show_entries',
        'stream=sample_rate,channels:format=duration',
        '-of',
        'json',
        localPath,
      ],
      { timeout: 10_000 }
    );
    const parsed = JSON.parse(stdout) as {
      streams?: Array<{ sample_rate?: string; channels?: number }>;
      format?: { duration?: string };
    };
    const st = parsed.streams?.[0];
    if (st?.sample_rate) metrics.sampleRate = Number(st.sample_rate);
    if (st?.channels) metrics.channels = Number(st.channels);
    if (parsed.format?.duration) metrics.durationSec = Math.round(Number(parsed.format.duration));
  } catch {
    // ffprobe optional
  }

  try {
    const { stderr } = await execFileAsync(
      'ffmpeg',
      ['-hide_banner', '-i', localPath, '-af', 'volumedetect', '-f', 'null', '-'],
      { timeout: 15_000 }
    );
    const meanMatch = stderr.match(/mean_volume:\s*([-\d.]+)\s*dB/i);
    const maxMatch = stderr.match(/max_volume:\s*([-\d.]+)\s*dB/i);
    if (meanMatch) metrics.meanVolumeDb = Number(meanMatch[1]);
    if (maxMatch) metrics.maxVolumeDb = Number(maxMatch[1]);
  } catch {
    // ignore loudness probe failure
  }

  return metrics;
}

const PROFILE_DEFAULTS: Record<
  HarmonizeProfile,
  {
    bpm: number;
    key: string;
    instruments: string[];
    styleDirective: string;
    ffmpegFilter: string;
  }
> = {
  'worship-pro': {
    bpm: 72,
    key: 'Sol Maior (G)',
    instruments: ['Piano de Cauda', 'Violão de Aço', 'Guitarra Limpa', 'Baixo Elétrico', 'Bateria Acústica'],
    styleDirective:
      'professional studio gospel worship production, crystal-clear pitch-accurate Brazilian Portuguese vocals front and center, steady metronome-locked 4/4 worship groove, warm grand piano and lush atmospheric pads in exact harmonic alignment, dynamic soaring chorus without muddiness, zero off-beat drums',
    ffmpegFilter:
      'highpass=f=35,equalizer=f=260:t=q:w=1.2:g=-1.8,equalizer=f=2800:t=q:w=1.4:g=2.4,treble=g=1.4:f=9500,acompressor=threshold=-16dB:ratio=2.3:attack=15:release=150:makeup=1.5,loudnorm=I=-14:TP=-1.2:LRA=9',
  },
  'story-aligned': {
    bpm: 84,
    key: 'Dó Maior (C)',
    instruments: ['Violão de Aço', 'Piano de Cauda', 'Violino', 'Contrabaixo Acústico', 'Bateria Acústica'],
    styleDirective:
      'studio-grade narrative sung story with impeccable vocal-to-instrument synchronization, every vocal syllable locked smoothly to the beat, intimate restrained accompaniment on verses swelling harmoniously with the singer on choruses, crystal-clear Brazilian Portuguese diction, steady quantized rhythm',
    ffmpegFilter:
      'highpass=f=35,equalizer=f=290:t=q:w=1.2:g=-2.0,equalizer=f=3000:t=q:w=1.3:g=2.6,treble=g=1.0:f=10000,acompressor=threshold=-17dB:ratio=2.2:attack=12:release=130:makeup=1.4,loudnorm=I=-14:TP=-1.2:LRA=9',
  },
  'ballad-studio': {
    bpm: 78,
    key: 'Ré Maior (D)',
    instruments: ['Piano de Cauda', 'Violão de Nylon', 'Saxofone', 'Baixo Elétrico', 'Bateria Acústica'],
    styleDirective:
      'lush romantic studio ballad, warm velvet Brazilian Portuguese vocals perfectly in tune with piano and strings, steady gentle slow-ballad drum pocket, silky balanced harmonies, zero harsh frequencies, radio-ready master mix',
    ffmpegFilter:
      'highpass=f=32,equalizer=f=250:t=q:w=1.2:g=-1.6,equalizer=f=2600:t=q:w=1.5:g=2.0,treble=g=1.3:f=9000,acompressor=threshold=-16dB:ratio=2.1:attack=18:release=160:makeup=1.3,loudnorm=I=-14:TP=-1.2:LRA=9',
  },
  'band-locked': {
    bpm: 102,
    key: 'Lá Maior (A)',
    instruments: ['Violão de Aço', 'Acordeon/Sanfona', 'Baixo Elétrico', 'Bateria Acústica'],
    styleDirective:
      'tightly locked live band studio recording, punchy quantized drums and bass locked on the exact beat, cohesive guitars and accordion never clashing with the lead voice, clear energetic Brazilian Portuguese singing, clean modern radio master',
    ffmpegFilter:
      'highpass=f=38,equalizer=f=270:t=q:w=1.2:g=-2.0,equalizer=f=3100:t=q:w=1.4:g=2.2,treble=g=1.2:f=10000,acompressor=threshold=-15dB:ratio=2.6:attack=10:release=110:makeup=1.8,loudnorm=I=-13:TP=-1.2:LRA=8',
  },
  'acoustic-pure': {
    bpm: 86,
    key: 'Mi Menor (Em)',
    instruments: ['Violão de Nylon', 'Piano Elétrico (Rhodes)', 'Contrabaixo Acústico', 'Cajón'],
    styleDirective:
      'pure organic unplugged studio session, intimate natural Brazilian Portuguese vocals with warm breath and precise pitch, crisp rhythmic acoustic guitar and cajon locked in effortless pocket, zero synthetic artifacts, airy warm master',
    ffmpegFilter:
      'highpass=f=40,equalizer=f=240:t=q:w=1.3:g=-1.5,equalizer=f=2900:t=q:w=1.4:g=1.8,treble=g=1.0:f=10000,acompressor=threshold=-18dB:ratio=1.8:attack=20:release=160:makeup=1.2,loudnorm=I=-15:TP=-1.5:LRA=10',
  },
};

export function getProfileConfig(profile: HarmonizeProfile) {
  return PROFILE_DEFAULTS[profile] || PROFILE_DEFAULTS['worship-pro'];
}

export function inferBestProfile(track: Pick<Track, 'genres' | 'isStory' | 'title' | 'description'>): HarmonizeProfile {
  const haystack = `${track.genres.join(' ')} ${track.title} ${track.description}`.toLowerCase();
  if (/gospel|louvor|adora[cç][aã]o|worship|hino|pentecostal|deus|senhor|jesus|f[eé]/i.test(haystack)) {
    return 'worship-pro';
  }
  if (/rom[aâ]ntic|balada|seresta|bolero|sofr[eê]ncia|amor|saudade|slow jam|ballad/i.test(haystack)) {
    return 'ballad-studio';
  }
  if (track.isStory) {
    return 'story-aligned';
  }
  if (/ac[uú]stic|unplugged|bossa|mpb|folk/i.test(haystack)) {
    return 'acoustic-pure';
  }
  return 'band-locked';
}

/**
 * Curates conflicting instruments out of a track so the rhythm and harmony sit cleanly behind the voice.
 */
export function curateCohesiveInstruments(
  currentInstruments: string[],
  genres: string[],
  profile: HarmonizeProfile
): string[] {
  const gText = genres.join(' ').toLowerCase();
  const isAcousticOrWorship =
    profile === 'worship-pro' ||
    profile === 'acoustic-pure' ||
    /gospel|louvor|ac[uú]stic|sertanejo raiz|bossa|mpb|seresta/i.test(gText);

  let curated = [...currentInstruments];

  // Remove 808 electronic drum clashes in organic/worship/ballad mixes
  if (isAcousticOrWorship && curated.includes('Bateria Eletrônica (808)') && curated.includes('Bateria Acústica')) {
    curated = curated.filter((i) => i !== 'Bateria Eletrônica (808)');
  }
  if (profile === 'acoustic-pure') {
    curated = curated.filter((i) => i !== 'Guitarra Distorcida' && i !== 'Bateria Eletrônica (808)');
  }

  // Avoid instrument overcrowding (> 5 instruments often causes ACE-Step harmony muddiness)
  if (curated.length > 5) {
    curated = curated.slice(0, 5);
  }
  if (curated.length < 2) {
    return PROFILE_DEFAULTS[profile].instruments;
  }
  return curated;
}

/**
 * Diagnoses a track (lyrics, PT-BR pronunciation, rhythm/meter, instrument harmony, and real audio metrics).
 */
export async function diagnoseTrackForRepair(
  track: Pick<
    Track,
    'id' | 'title' | 'description' | 'lyrics' | 'genres' | 'instruments' | 'voice' | 'duration' | 'isStory' | 'instrumentalOnly'
  >,
  localAudioPath: string | null
): Promise<HarmonizeDiagnosis> {
  const issues: HarmonizeIssue[] = [];
  let deductions = 0;

  const lyrics = track.lyrics || '';
  const profile = inferBestProfile(track);
  const defaults = PROFILE_DEFAULTS[profile];
  const curatedInstruments = curateCohesiveInstruments(track.instruments || [], track.genres || [], profile);

  // 1. Check PT-BR & vocal diction issues
  if (!track.instrumentalOnly && lyrics.trim()) {
    const rawLines = lyrics.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const sungLines = rawLines.filter((l) => !/^\[.*\]$/.test(l) && !/^\(.*\)$/.test(l));

    // Speaker labels / markdown noise
    const hasNoisyMarkers = sungLines.some(
      (l) =>
        /^(?:voz\s*\d*|homem|mulher|narrador|coro)\s*(?:\([^)]*\))?\s*[:\-–]/i.test(l) ||
        /\([^)]+\)/.test(l) ||
        /[*#]{2,}/.test(l)
    );
    if (hasNoisyMarkers) {
      deductions += 14;
      issues.push({
        id: 'noisy-markers',
        category: 'ptbr',
        severity: 'high',
        title: 'Marcações no meio da letra atrapalham o canto',
        detail:
          'Detectamos rótulos como "Voz 1:", rubricas entre parênteses ou símbolos markdown que fazem a IA tropeçar ou cortar palavras.',
      });
    }

    // "Reza" check
    if (/\brez(?:a|as|ar|o|ando|ou|aram|ava|avam|e|em|emos|ei)\b/i.test(lyrics)) {
      deductions += 8;
      issues.push({
        id: 'reza-vocab',
        category: 'ptbr',
        severity: 'medium',
        title: 'Palavra "reza/rezar" encontrada na letra',
        detail: 'Será substituída automaticamente por "oração/orar" mantendo a gramática certa.',
      });
    }

    // Phonetic / foreign words check
    const phoneticTest = applyPortuguesePhonetics(lyrics);
    if (phoneticTest !== lyrics) {
      deductions += 12;
      issues.push({
        id: 'ptbr-phonetics',
        category: 'ptbr',
        severity: 'high',
        title: 'Palavras com risco de pronúncia errada em PT-BR',
        detail:
          'Encontrados nomes ou termos estrangeiros (ex: com "th", marcas ou anglicismos) que exigem guia fonético brasileiro para o cantor pronunciar corretamente.',
      });
    }

    // Overly long lines -> off-beat rushing & clipped words
    const longLines = sungLines.filter((l) => l.split(/\s+/).filter(Boolean).length > 11);
    if (longLines.length > 0) {
      deductions += 15;
      issues.push({
        id: 'long-lines-rhythm',
        category: 'rhythm',
        severity: 'high',
        title: `${longLines.length} verso(s) longos demais para o compasso`,
        detail:
          'Frases com mais de 11 palavras fazem o cantor correr fora da batida e cortar sílabas. Vamos quebrar e alinhar na métrica exata.',
      });
    }

    // Missing section tags
    const hasTags = rawLines.some((l) => /^\[.*\]$/.test(l));
    if (!hasTags) {
      deductions += 10;
      issues.push({
        id: 'missing-structure',
        category: 'harmony',
        severity: 'medium',
        title: 'Faltam divisões musicais ([Verso], [Refrão], [Ponte])',
        detail:
          'Sem divisões claras, os instrumentos não sabem quando aliviar no verso e crescer no refrão junto com a voz.',
      });
    }

    // Word density vs duration
    const totalWords = sungLines.reduce((acc, l) => acc + l.split(/\s+/).filter(Boolean).length, 0);
    const wordsPerSec = track.duration > 0 ? totalWords / track.duration : 0;
    if (wordsPerSec > 1.65) {
      deductions += 14;
      issues.push({
        id: 'dense-tempo',
        category: 'rhythm',
        severity: 'high',
        title: 'Excesso de palavras para o tempo da música',
        detail: `Densidade atual de ${wordsPerSec.toFixed(2)} palavras/seg (ideal ≤ 1.55). Ajustaremos o compasso e o respiro vocal.`,
      });
    }

    // Wrong language configured
    if (track.voice?.language && !track.voice.language.toLowerCase().includes('portugu')) {
      deductions += 16;
      issues.push({
        id: 'wrong-vocal-lang',
        category: 'ptbr',
        severity: 'high',
        title: `Idioma vocal está em "${track.voice.language}"`,
        detail:
          'Para pronúncia natural do Brasil, vamos travar o idioma vocal em Português (Brasil) / vocal_language="pt".',
      });
    }
  }

  // 2. Check Instrument Harmony / Clash
  const insts = track.instruments || [];
  if (insts.includes('Bateria Eletrônica (808)') && insts.includes('Bateria Acústica')) {
    deductions += 14;
    issues.push({
      id: 'dual-drums-clash',
      category: 'rhythm',
      severity: 'high',
      title: 'Conflito de batida: Bateria Acústica + Eletrônica (808) juntas',
      detail:
        'Usar duas baterias diferentes ao mesmo tempo gera batidas duplicadas e fora de tempo. Vamos manter apenas uma base rítmica firme.',
    });
  }
  if (insts.length > 5) {
    deductions += 10;
    issues.push({
      id: 'too-many-instruments',
      category: 'harmony',
      severity: 'medium',
      title: `Arranjo carregado (${insts.length} instrumentos disputando com a voz)`,
      detail:
        'Excesso de instrumentos simultâneos embola a harmonia. Vamos enxugar para os 4–5 instrumentos ideais do estilo.',
    });
  }

  // 3. Real audio loudness / mastering check via ffmpeg
  const audioMetrics = await analyzeAudioFileMetrics(localAudioPath);
  if (audioMetrics.meanVolumeDb !== undefined) {
    if (audioMetrics.meanVolumeDb < -19) {
      deductions += 8;
      issues.push({
        id: 'low-loudness',
        category: 'audio',
        severity: 'medium',
        title: `Volume médio baixo (${audioMetrics.meanVolumeDb.toFixed(1)} dB)`,
        detail: 'A masterização profissional vai elevar o ganho com clareza para padrão -14 LUFS de streaming.',
      });
    }
    if (audioMetrics.maxVolumeDb !== undefined && audioMetrics.maxVolumeDb >= -0.2) {
      deductions += 8;
      issues.push({
        id: 'clipping-risk',
        category: 'audio',
        severity: 'medium',
        title: `Picos no limite de saturação (${audioMetrics.maxVolumeDb.toFixed(1)} dB)`,
        detail: 'Vamos aplicar EQ limpa + True Peak Limiter (-1.2 dB) para eliminar distorções nos refrões.',
      });
    }
  }

  if (issues.length === 0) {
    issues.push({
      id: 'polish-ready',
      category: 'audio',
      severity: 'info',
      title: 'Base boa — pronta para acabamento de estúdio',
      detail:
        'Podemos travar BPM, harmonizar voz + instrumentos em tom fixo e aplicar masterização -14 LUFS para nível profissional.',
    });
  }

  const qualityScore = Math.max(28, Math.min(94, 96 - deductions));

  return {
    trackId: track.id,
    qualityScore,
    issues,
    recommendedProfile: profile,
    recommendedBpm: defaults.bpm,
    recommendedKey: defaults.key,
    recommendedInstruments: curatedInstruments,
    audioMetrics,
  };
}

/**
 * Applies REAL studio DSP mastering via local ffmpeg (EQ vocal presence, low-mud cleanup,
 * bus compression, broadcast loudness -14 LUFS, true peak limiter).
 * Falls back safely to inputBuffer if ffmpeg isn't available or fails.
 */
export async function masterAudioBufferWithFfmpeg(
  inputBuffer: Buffer,
  inputFormat: AudioFormat,
  profile: HarmonizeProfile
): Promise<{ buffer: Buffer; format: AudioFormat; mastered: boolean }> {
  const hasFfmpeg = await isFfmpegAvailable();
  if (!hasFfmpeg || inputBuffer.length < 4096) {
    return { buffer: inputBuffer, format: inputFormat, mastered: false };
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'studiowave-master-'));
  const inFile = path.join(tmpDir, `in.${inputFormat}`);
  const outFile = path.join(tmpDir, `out.${inputFormat}`);

  try {
    fs.writeFileSync(inFile, inputBuffer);
    const filterChain = getProfileConfig(profile).ffmpegFilter;
    const args =
      inputFormat === 'mp3'
        ? ['-y', '-hide_banner', '-i', inFile, '-af', filterChain, '-ar', '48000', '-ac', '2', '-b:a', '256k', outFile]
        : ['-y', '-hide_banner', '-i', inFile, '-af', filterChain, '-ar', '48000', '-ac', '2', '-c:a', 'pcm_s16le', outFile];

    await execFileAsync('ffmpeg', args, { timeout: 240_000 });

    if (fs.existsSync(outFile)) {
      const outBuf = fs.readFileSync(outFile);
      if (outBuf.length > 4096) {
        return { buffer: outBuf, format: inputFormat, mastered: true };
      }
    }
  } catch (err) {
    console.warn('[StudioWave] Masterização ffmpeg aviso (usando áudio original):', (err as Error).message);
  } finally {
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    } catch {
      // ignore temp cleanup error
    }
  }

  return { buffer: inputBuffer, format: inputFormat, mastered: false };
}

/**
 * Deterministic PT-BR lyric cleaner/meter balancer used both as fast pre-check
 * and offline fallback when polishing lyrics for harmonization.
 */
export function deterministicPolishPtBrLyrics(rawLyrics: string): {
  polishedLyrics: string;
  changesSummary: string[];
} {
  const changes: string[] = [];
  const original = (rawLyrics || '').trim();
  const cleaned = cleanUserPastedLyrics(original).lyrics;
  if (cleaned !== original) {
    changes.push('Removidas marcações extras/markdown e preservada a estrutura limpa de estrofes.');
  }

  const noReza = replaceRezaWithOracao(cleaned);
  if (noReza !== cleaned) {
    changes.push('Substituído "reza/rezar" por "oração/orar" com gramática correta.');
  }

  const lines = noReza.split(/\r?\n/);
  const balanced: string[] = [];
  let strippedSpeakers = false;
  let splitCount = 0;

  for (const raw of lines) {
    let line = raw.trim();
    if (!line) {
      if (balanced.length > 0 && balanced[balanced.length - 1] !== '') balanced.push('');
      continue;
    }
    if (/^\[.*\]$/.test(line)) {
      balanced.push(line);
      continue;
    }
    if (/^\(.*\)$/.test(line)) {
      strippedSpeakers = true;
      continue;
    }

    const beforeSpeaker = line;
    line = line
      .replace(
        /^(?:voz\s*\d*|homem|mulher|narrador(?:a)?|cantor(?:a)?|coro|dueto|galera|todos)\s*(?:\([^)]*\))?\s*[:\-–—]\s*/i,
        ''
      )
      .replace(/\([^)]*\)/g, ' ')
      .replace(/["""'']/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (line !== beforeSpeaker) strippedSpeakers = true;
    if (!line) continue;

    const words = line.split(/\s+/).filter(Boolean);
    if (words.length > 10) {
      const half = Math.ceil(words.length / 2);
      balanced.push(words.slice(0, half).join(' '));
      balanced.push(words.slice(half).join(' '));
      splitCount++;
    } else {
      balanced.push(line);
    }
  }

  if (strippedSpeakers) {
    changes.push('Removidos rótulos de falante ("Voz 1:") e rubricas para evitar tropeços no vocal.');
  }
  if (splitCount > 0) {
    changes.push(`Equilibrados ${splitCount} verso(s) longos para encaixar certinho na batida sem cortar palavras.`);
  }
  if (applyPortuguesePhonetics(balanced.join('\n')) !== balanced.join('\n')) {
    changes.push('Guia fonético PT-BR ativado internamente para pronunciar nomes e termos estrangeiros sem sotaque errado.');
  }
  if (changes.length === 0) {
    changes.push('Letra revisada e alinhada ao padrão Português Brasileiro cantável.');
  }

  return {
    polishedLyrics: balanced.join('\n').trim(),
    changesSummary: changes,
  };
}
