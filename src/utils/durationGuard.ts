export const HARD_MAX_SECONDS = 300; // 5 minutes strict ceiling

export interface LyricTrimResult {
  trimmedLyrics: string;
  wasTrimmed: boolean;
  estimatedSeconds: number;
  maxSeconds: number;
  totalWords: number;
  maxWords: number;
  droppedLines: number;
}

export function formatMinSec(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, '0')}`;
}

/**
 * Estimates sung duration and cleanly trims excess lyrics beyond the selected timer
 * (hard-capped at 5:00 / 300s) so music engines NEVER block or reject long lyrics.
 */
export function guardLyricsForDuration(rawLyrics: string, maxDurationSec: number): LyricTrimResult {
  const maxSeconds = Math.max(30, Math.min(HARD_MAX_SECONDS, Math.round(maxDurationSec || HARD_MAX_SECONDS)));
  // Realistic musical singing budget (~1.85 words/sec including intro, chorus pauses & instrumental breaks)
  const maxWords = Math.max(45, Math.floor(maxSeconds * 1.85));
  // Hard engine-safe character ceiling so HeartMuLa / Lyria never reject payload size
  const maxChars = Math.min(2000, Math.max(380, Math.floor(maxSeconds * 9.5)));

  const lines = (rawLyrics || '').split(/\r?\n/);
  let totalWords = 0;
  for (const l of lines) {
    const t = l.trim();
    if (!t || /^\[.*\]$/.test(t) || /^\(.*\)$/.test(t)) continue;
    totalWords += t.split(/\s+/).filter(Boolean).length;
  }

  const estimatedSeconds = Math.round(totalWords / 1.85);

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

    // Avoid dangling section header at the very end if near the budget
    if (isTag && (usedWords >= maxWords - 4 || usedChars >= maxChars - 35)) {
      stopped = true;
      continue;
    }

    kept.push(rawLine);
    usedWords += lineWords;
    usedChars += lineChars;
  }

  // Strip trailing empty lines or orphan section tags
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
    estimatedSeconds,
    maxSeconds,
    totalWords,
    maxWords,
    droppedLines,
  };
}
