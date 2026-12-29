import { SyncedLyricLine, VoiceConfig } from './types.js';

export const DEFAULT_VOICE: VoiceConfig = {
  formation: 'Voz Masculina',
  timbre: 'Rouca/Emocionada',
  emotion: 72,
  naturalness: 96,
  language: 'Português (Brasil)',
};

const VOICE_FORMATION_MAP: Record<string, string> = {
  'Voz Masculina': 'natural solo male lead vocalist',
  'Voz Feminina': 'natural solo female lead vocalist',
  'Dueto (Homem + Mulher)': 'expressive male and female vocal duet trading verses and harmonizing on the chorus',
  'Coral/Gospel': 'lead vocalist backed by a warm rich soulful gospel choir',
  'Banda com Backing Vocals': 'authentic lead vocalist with tight organic band backing harmonies',
  'Galera / Resenha com Risadas': 'energetic comedic lead vocalist backed by lively friends laughing, joking, and singing cheerful call-and-response choruses',
};

const VOICE_TIMBRE_MAP: Record<string, string> = {
  'Suave/Aveludada': 'silky, warm, velvety smooth tone',
  'Rouca/Emocionada': 'slightly raspy, deeply emotional, heartfelt organic voice',
  'Potente/Rasgada': 'powerful, resonant, gritty full-chest vocal projection',
  'Grave Profundo': 'deep baritone, rich low-register warm voice',
  'Aguda Cristalina': 'crystalline, clear, soaring bright high vocal timbre',
  'Sussurrada/Intimista': 'intimate, close-mic breathy whispered singing delivery',
  'Divertida/Tirando Onda': 'playful, lively, comedic teasing singing delivery full of wit, cheerful exaggerations, and fun smiles in the voice',
  'Sarcástica/Deboche': 'cheeky, sarcastic, theatrical comedic vocal delivery with witty ironic inflection and playful mockery',
};

const LANGUAGE_MAP: Record<string, string> = {
  'Português (Brasil)': 'Brazilian Portuguese (authentic Brazilian accent, natural phrasing and pronunciation)',
  'Inglês': 'English',
  'Espanhol': 'Spanish',
  'Italiano': 'Italian',
  'Francês': 'French',
  'Japonês': 'Japanese',
};

export interface BuildPromptInput {
  title?: string;
  description?: string;
  lyrics?: string;
  genres: string[];
  instruments: string[];
  voice: VoiceConfig;
  instrumentalOnly: boolean;
  negativePrompt?: string;
  isStory?: boolean;
  storyTone?: string;
  storyArrangement?: 'cinematic' | 'intimate' | 'groove';
  sagaTitle?: string;
  chapterNumber?: number;
  totalChapters?: number;
  durationHint?: number;
}

export const HARD_MAX_DURATION_SEC = 600; // 10 minutes ceiling on NVIDIA L4 (auto-capped to 300s on T4/Lyria)

export interface TrimmedLyricsGuardResult {
  trimmedLyrics: string;
  wasTrimmed: boolean;
  droppedLines: number;
  maxSeconds: number;
}

/**
 * Strictly limits any lyrics to fit within the chosen duration (up to 10:00 on L4, 5:00 on T4/Lyria)
 * and bars the excess cleanly before sending to the audio engine.
 */
export function enforceMaxDurationLyrics(
  rawLyrics: string,
  maxDurationSec = HARD_MAX_DURATION_SEC,
  maxCharCeiling = 4600
): TrimmedLyricsGuardResult {
  const maxSeconds = Math.max(30, Math.min(HARD_MAX_DURATION_SEC, Math.round(maxDurationSec || 300)));
  if (!rawLyrics || !rawLyrics.trim()) {
    return { trimmedLyrics: '', wasTrimmed: false, droppedLines: 0, maxSeconds };
  }

  const maxWords = Math.max(40, Math.min(Math.floor(maxCharCeiling / 5.0), Math.floor(maxSeconds * 1.85)));
  const maxChars = Math.min(maxCharCeiling, Math.max(320, Math.floor(maxSeconds * 8.2)));

  const lines = rawLyrics.split(/\r?\n/);
  const kept: string[] = [];
  let usedWords = 0;
  let usedChars = 0;
  let droppedLines = 0;
  let stopped = false;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (stopped) {
      if (trimmed && !/^\[.*\]$/.test(trimmed)) droppedLines++;
      continue;
    }

    if (!trimmed) {
      if (kept.length > 0 && kept[kept.length - 1] !== '') kept.push('');
      continue;
    }

    const isTag = /^\[.*\]$/.test(trimmed);
    const isCue = /^\(.*\)$/.test(trimmed);
    const lineWords = isTag || isCue ? 0 : trimmed.split(/\s+/).filter(Boolean).length;
    const lineChars = trimmed.length + 1;

    if (!isTag && (usedWords + lineWords > maxWords || usedChars + lineChars > maxChars)) {
      stopped = true;
      droppedLines++;
      continue;
    }

    if (isTag && (usedWords >= maxWords - 4 || usedChars >= maxChars - 35)) {
      stopped = true;
      continue;
    }

    kept.push(rawLine);
    usedWords += lineWords;
    usedChars += lineChars;
  }

  while (kept.length > 0) {
    const last = kept[kept.length - 1].trim();
    if (!last || /^\[.*\]$/.test(last)) {
      kept.pop();
    } else {
      break;
    }
  }

  if (stopped && kept.length > 0) {
    kept.push('', '[Outro]');
  }

  return {
    trimmedLyrics: kept.join('\n').trim(),
    wasTrimmed: stopped && droppedLines > 0,
    droppedLines,
    maxSeconds,
  };
}

export function buildOptimizedMusicPrompt(input: BuildPromptInput): string {
  const genresText = input.genres.length > 0 ? input.genres.join(' + ') : 'MPB + Acústico';
  const instrumentsText =
    input.instruments.length > 0
      ? input.instruments.join(', ')
      : 'Violão de Aço, Piano de Cauda, Baixo Elétrico, Bateria Acústica';

  const emotionDesc =
    input.voice.emotion >= 80
      ? 'intense, passionate, soaring emotional climax'
      : input.voice.emotion >= 55
      ? 'warm, heartfelt, expressive dynamic arc'
      : input.voice.emotion >= 30
      ? 'relaxed, nostalgic, gentle groove'
      : 'calm, meditative, delicate and serene';

  const naturalnessDesc =
    input.voice.naturalness >= 80
      ? 'ultra-realistic human vocal performance with audible subtle breaths, organic phrasing, natural vibrato, live studio room warmth, zero robotic artifacts, zero harsh autotune'
      : input.voice.naturalness >= 50
      ? 'natural studio-polished human singing voice with authentic articulation and organic dynamics'
      : 'clean modern pop-polished vocal production';

  const cappedSec = Math.max(30, Math.min(300, input.durationHint || (input.isStory ? 210 : 180)));
  const capMin = Math.floor(cappedSec / 60);
  const capRem = cappedSec % 60;
  const capFmt = `${capMin}:${capRem.toString().padStart(2, '0')}`;
  const durationStr = `Target length around ${capFmt} (${cappedSec} seconds). STRICT LIMIT: do NOT exceed ${capFmt} (hard maximum 5:00 / 300 seconds).`;

  const parts: string[] = [];

  parts.push(
    `Studio-grade 48kHz master recording. Genre fusion: ${genresText}.`
  );

  if (input.title) {
    parts.push(`Song title: "${input.title}".`);
  }

  if (input.isStory) {
    const sagaNote =
      input.sagaTitle && input.chapterNumber
        ? ` This is Chapter ${input.chapterNumber} of ${input.totalChapters || '?'} in the musical saga "${input.sagaTitle}". Maintain consistent vocal identity and signature instrumentation.`
        : '';
    const arrGuidance =
      input.storyArrangement === 'intimate'
        ? 'Keep instruments delicate, spacious, and tightly responsive to every vocal breath so the sung narrative is effortlessly intelligible.'
        : input.storyArrangement === 'groove'
        ? 'Lock the drums, bass, and melodic instruments tightly to the vocal rhythmic phrasing from start to finish.'
        : 'Align instrumental dynamics tightly with the vocal arc: sparse intimate accompaniment during storytelling verses, swelling harmoniously in unison with the voice on choruses and bridge climax, resolving gently on the outro.';
    parts.push(
      `Narrative sung story (${input.storyTone || 'Emocionante / Cinematográfico'}): deliver the lyrics like a captivating, emotionally clear sung story with vivid musical storytelling. ${arrGuidance}${sagaNote}`
    );
  }

  if (input.description?.trim()) {
    parts.push(`Creative direction: ${input.description.trim()}.`);
  }

  parts.push(`Instrumentation & arrangement: rich multi-instrument live mix featuring ${instrumentsText}.`);
  parts.push(`Mood & energy: ${emotionDesc}. ${durationStr}`);

  if (input.instrumentalOnly) {
    parts.push('Vocals: Strictly instrumental track only. No singing, no spoken words, no vocals.');
  } else {
    const formation = VOICE_FORMATION_MAP[input.voice.formation] || input.voice.formation;
    const timbre = VOICE_TIMBRE_MAP[input.voice.timbre] || input.voice.timbre;
    const lang = LANGUAGE_MAP[input.voice.language] || input.voice.language;
    parts.push(
      `Vocals: ${formation}, ${timbre}, singing in ${lang}. ${naturalnessDesc}.`
    );
  }

  const negItems: string[] = [];
  if (input.voice.naturalness >= 75 && !input.instrumentalOnly) {
    negItems.push('robotic voices', 'synthetic metallic artifacts', 'excessive harsh autotune');
  }
  if (input.negativePrompt?.trim()) {
    negItems.push(input.negativePrompt.trim());
  }
  if (negItems.length > 0) {
    parts.push(`Avoid strictly: ${negItems.join(', ')}.`);
  }

  if (!input.instrumentalOnly && input.lyrics?.trim()) {
    parts.push(`\nSing these exact structured lyrics clearly and musically:\n${input.lyrics.trim()}`);
  }

  return parts.join('\n');
}

/**
 * Estimates smart section-aware timestamps for synced karaoke display
 * immediately upon creation (before optional AI transcription).
 */
export function estimateSyncedLyrics(lyrics: string, totalDuration: number): SyncedLyricLine[] {
  if (!lyrics || !lyrics.trim()) return [];
  const rawLines = lyrics
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (rawLines.length === 0) return [];

  const duration = Math.max(12, totalDuration || 30);
  interface WeightedLine {
    text: string;
    section: string;
    weight: number;
    isHeader: boolean;
  }

  let currentSection = 'Verso';
  const items: WeightedLine[] = [];

  for (const line of rawLines) {
    const headerMatch = line.match(/^\[([^\]]+)\]$/);
    if (headerMatch) {
      currentSection = headerMatch[1].trim();
      const lower = currentSection.toLowerCase();
      // Give instrumental sections extra breathing room
      const weight =
        lower.includes('solo') || lower.includes('instrumental')
          ? 3.2
          : lower.includes('intro') || lower.includes('outro') || lower.includes('final')
          ? 2.2
          : 0.9;
      items.push({ text: `[${currentSection}]`, section: currentSection, weight, isHeader: true });
    } else {
      const words = line.split(/\s+/).filter(Boolean).length;
      const weight = Math.max(1.2, Math.min(4.5, words * 0.34));
      items.push({ text: line, section: currentSection, weight, isHeader: false });
    }
  }

  const totalWeight = items.reduce((sum, it) => sum + it.weight, 0);
  const introPad = Math.min(2.0, duration * 0.06);
  const outroPad = Math.min(2.0, duration * 0.06);
  const usable = Math.max(6, duration - introPad - outroPad);

  const synced: SyncedLyricLine[] = [];
  let cursor = introPad;

  for (const it of items) {
    const slice = (it.weight / totalWeight) * usable;
    const start = Number(cursor.toFixed(2));
    const end = Number(Math.min(duration, cursor + slice).toFixed(2));
    synced.push({
      time: start,
      endTime: end,
      text: it.text,
      section: it.section,
    });
    cursor += slice;
  }

  return synced;
}
