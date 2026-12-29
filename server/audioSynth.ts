/**
 * High-craft Stereo 44.1kHz WAV Musical Preview Synthesizer for Demo Mode.
 * Generates genuinely pleasant, genre-aware harmonic progressions, warm chords,
 * bassline, subtle percussion groove, and melodic motif — plus real waveform peaks
 * and studio SVG cover art when running without an API key.
 */

interface GenreMusicProfile {
  bpm: number;
  rootMidi: number;
  chords: number[][]; // intervals relative to rootMidi
  melodyScale: number[];
  style: 'acoustic' | 'electronic' | 'rock' | 'orchestral' | 'brazilian' | 'lofi';
}

const GENRE_PROFILES: Array<{ keywords: string[]; profile: GenreMusicProfile }> = [
  {
    keywords: ['gospel', 'louvor', 'adoração', 'worship', 'pentecostal', 'harpa', 'hinos', 'coral'],
    profile: {
      bpm: 74,
      rootMidi: 53, // F3 warm gospel key
      chords: [
        [0, 4, 7, 12, 16], // Fmaj
        [7, 11, 14, 19, 23], // C/E feel
        [9, 12, 16, 19, 24], // Dm7
        [5, 9, 12, 17, 21], // Bbmaj7
      ],
      melodyScale: [0, 2, 4, 5, 7, 9, 12, 14, 16],
      style: 'orchestral',
    },
  },
  {
    keywords: ['sertanejo', 'country', 'folk', 'acústico', 'viola'],
    profile: {
      bpm: 88,
      rootMidi: 55, // G3
      chords: [
        [0, 4, 7, 12],
        [7, 11, 14, 19],
        [9, 12, 16, 21],
        [5, 9, 12, 17],
      ],
      melodyScale: [0, 2, 4, 7, 9, 12, 14, 16],
      style: 'acoustic',
    },
  },
  {
    keywords: ['bossa', 'mpb', 'jazz', 'samba', 'pagode', 'soul', 'r&b'],
    profile: {
      bpm: 96,
      rootMidi: 53, // F3
      chords: [
        [0, 4, 7, 11], // maj7
        [9, 12, 16, 19], // Am7
        [2, 5, 9, 12], // Dm7
        [7, 11, 14, 17], // G7
      ],
      melodyScale: [0, 2, 4, 7, 9, 11, 12, 14],
      style: 'brazilian',
    },
  },
  {
    keywords: ['synthwave', 'house', 'techno', 'eletrônica', 'pop', 'funk', 'piseiro', 'forró'],
    profile: {
      bpm: 116,
      rootMidi: 57, // A3
      chords: [
        [0, 3, 7, 10],
        [8, 12, 15, 19],
        [3, 7, 10, 15],
        [10, 14, 17, 22],
      ],
      melodyScale: [0, 3, 5, 7, 10, 12, 15],
      style: 'electronic',
    },
  },
  {
    keywords: ['rock', 'metal', 'blues', 'indie', 'hip-hop', 'rap'],
    profile: {
      bpm: 108,
      rootMidi: 52, // E3
      chords: [
        [0, 3, 7, 12],
        [8, 12, 15, 20],
        [10, 14, 17, 22],
        [7, 11, 14, 19],
      ],
      melodyScale: [0, 3, 5, 7, 10, 12, 15],
      style: 'rock',
    },
  },
  {
    keywords: ['orquestral', 'cinema', 'trilha', 'épica', 'gospel'],
    profile: {
      bpm: 82,
      rootMidi: 50, // D3
      chords: [
        [0, 3, 7, 12, 15],
        [8, 12, 15, 20, 24],
        [3, 7, 10, 15, 19],
        [10, 14, 17, 22, 26],
      ],
      melodyScale: [0, 2, 3, 5, 7, 8, 10, 12, 14],
      style: 'orchestral',
    },
  },
  {
    keywords: ['lo-fi', 'reggae'],
    profile: {
      bpm: 78,
      rootMidi: 55,
      chords: [
        [0, 4, 7, 11],
        [4, 7, 11, 14],
        [9, 12, 16, 19],
        [5, 9, 12, 16],
      ],
      melodyScale: [0, 2, 4, 7, 9, 11, 12],
      style: 'lofi',
    },
  },
];

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function hashSeed(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function pickProfile(genres: string[], seed: number): GenreMusicProfile {
  const joined = genres.join(' ').toLowerCase();
  for (const entry of GENRE_PROFILES) {
    if (entry.keywords.some((kw) => joined.includes(kw))) {
      return entry.profile;
    }
  }
  return GENRE_PROFILES[seed % GENRE_PROFILES.length].profile;
}

export interface SynthesizedDemoResult {
  wavBuffer: Buffer;
  duration: number;
  waveform: number[];
}

export function synthesizeDemoTrack(params: {
  title: string;
  genres: string[];
  instruments: string[];
  emotion: number;
  durationSec?: number;
}): SynthesizedDemoResult {
  const sampleRate = 44100;
  const duration = Math.max(18, Math.min(180, params.durationSec || 26));
  const numSamples = Math.floor(sampleRate * duration);
  const left = new Float32Array(numSamples);
  const right = new Float32Array(numSamples);

  const seed = hashSeed(`${params.title}|${params.genres.join(',')}|${params.instruments.join(',')}`);
  const profile = pickProfile(params.genres, seed);
  const bpm = profile.bpm + Math.round(((params.emotion - 50) / 50) * 10);
  const beatSec = 60 / bpm;
  const barSec = beatSec * 4;

  // Deterministic pseudo-random for subtle snare noise & melody variation
  let rngState = seed || 12345;
  const rand = () => {
    rngState = (Math.imul(1664525, rngState) + 1013904223) >>> 0;
    return rngState / 4294967296;
  };

  // Build melodic phrase (16 eighth-note slots per 2 bars)
  const melodySlots: number[] = [];
  for (let i = 0; i < 16; i++) {
    if (i % 4 === 0 || rand() > 0.35) {
      const degree = profile.melodyScale[Math.floor(rand() * profile.melodyScale.length)];
      melodySlots.push(profile.rootMidi + 12 + degree);
    } else {
      melodySlots.push(-1); // rest
    }
  }

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const barIndex = Math.floor(t / barSec);
    const barPos = t - barIndex * barSec;
    const beatPos = t % beatSec;
    const beatInBar = Math.floor(barPos / beatSec);
    const eighthIndex = Math.floor(t / (beatSec / 2));
    const eighthPos = t % (beatSec / 2);

    const chord = profile.chords[barIndex % profile.chords.length];

    // 1. Warm Stereo Pad / Electric Piano Chords
    let padL = 0;
    let padR = 0;
    const chordEnv = Math.min(1, barPos / 0.14) * Math.exp(-barPos * (profile.style === 'acoustic' ? 1.1 : 0.45));
    for (let c = 0; c < chord.length; c++) {
      const f = midiToFreq(profile.rootMidi + chord[c]);
      const detune = (c % 2 === 0 ? 1 : -1) * 0.0025;
      const toneL =
        Math.sin(2 * Math.PI * f * (1 + detune) * t) * 0.65 +
        Math.sin(2 * Math.PI * f * 2 * t) * 0.22 +
        Math.sin(2 * Math.PI * f * 3 * t) * 0.08;
      const toneR =
        Math.sin(2 * Math.PI * f * (1 - detune) * t) * 0.65 +
        Math.sin(2 * Math.PI * f * 2 * t) * 0.22 +
        Math.sin(2 * Math.PI * f * 3 * t) * 0.08;
      padL += toneL * chordEnv * 0.14;
      padR += toneR * chordEnv * 0.14;
    }

    // 2. Acoustic / Pluck Arpeggio on eighth notes
    const arpNote = profile.rootMidi + chord[eighthIndex % chord.length] + 12;
    const arpFreq = midiToFreq(arpNote);
    const arpEnv = Math.min(1, eighthPos / 0.008) * Math.exp(-eighthPos * 8.5);
    const arpSig =
      (Math.sin(2 * Math.PI * arpFreq * t) * 0.7 + Math.sin(2 * Math.PI * arpFreq * 2 * t) * 0.3) *
      arpEnv *
      0.13;
    const arpPan = eighthIndex % 2 === 0 ? 0.35 : 0.65;

    // 3. Warm Sub/Electric Bass
    const bassMidi = profile.rootMidi - 12 + chord[0];
    const bassFreq = midiToFreq(bassMidi);
    const bassEnv = Math.min(1, beatPos / 0.015) * Math.exp(-beatPos * 2.8);
    const bassGate = beatInBar === 0 || beatInBar === 2 ? 1.0 : 0.45;
    const bassSig =
      (Math.sin(2 * Math.PI * bassFreq * t) * 0.8 + Math.sin(2 * Math.PI * bassFreq * 2 * t) * 0.2) *
      bassEnv *
      bassGate *
      0.24;

    // 4. Expressive Melodic Lead (enters after bar 1)
    let leadSig = 0;
    if (barIndex >= 1 && t < duration - 2.2) {
      const slotMidi = melodySlots[eighthIndex % melodySlots.length];
      if (slotMidi > 0) {
        const lf = midiToFreq(slotMidi);
        const vibrato = 1 + 0.004 * Math.sin(2 * Math.PI * 5.2 * t);
        const leadEnv = Math.min(1, eighthPos / 0.025) * Math.exp(-eighthPos * 3.2);
        leadSig =
          (Math.sin(2 * Math.PI * lf * vibrato * t) * 0.72 +
            Math.sin(2 * Math.PI * lf * 2 * vibrato * t) * 0.18 +
            Math.sin(2 * Math.PI * lf * 3 * t) * 0.06) *
          leadEnv *
          0.17;
      }
    }

    // 5. Gentle Percussion Groove (kick + soft snare + hi-hat)
    let drumSig = 0;
    if (profile.style !== 'orchestral' || barIndex >= 2) {
      // Kick on beat 0 and 2
      if (beatInBar === 0 || beatInBar === 2) {
        if (beatPos < 0.18) {
          const kickFreq = 46 + 95 * Math.exp(-beatPos * 28);
          const kickEnv = Math.exp(-beatPos * 16);
          drumSig += Math.sin(2 * Math.PI * kickFreq * beatPos) * kickEnv * 0.25;
        }
      }
      // Soft snare/rim on beat 1 and 3
      if ((beatInBar === 1 || beatInBar === 3) && beatPos < 0.14) {
        const noise = rand() * 2 - 1;
        const snareEnv = Math.exp(-beatPos * 24);
        drumSig += (noise * 0.65 + Math.sin(2 * Math.PI * 190 * beatPos) * 0.35) * snareEnv * 0.11;
      }
      // Crisp hi-hat on 8th notes
      if (eighthPos < 0.045) {
        const hatEnv = Math.exp(-eighthPos * 75);
        drumSig += (rand() * 2 - 1) * hatEnv * 0.035;
      }
    }

    // Master Fade In / Fade Out + Soft Limiter
    let masterEnv = 1;
    if (t < 1.2) masterEnv = t / 1.2;
    else if (t > duration - 2.4) masterEnv = Math.max(0, (duration - t) / 2.4);

    const rawL = (padL + arpSig * (1 - arpPan) + bassSig + leadSig * 0.95 + drumSig) * masterEnv;
    const rawR = (padR + arpSig * arpPan + bassSig + leadSig * 1.05 + drumSig) * masterEnv;

    left[i] = Math.tanh(rawL * 1.15);
    right[i] = Math.tanh(rawR * 1.15);
  }

  // Subtle stereo echo/reverb tail for studio width
  const delaySamples = Math.floor(sampleRate * 0.28);
  for (let i = delaySamples; i < numSamples; i++) {
    left[i] = Math.tanh(left[i] + right[i - delaySamples] * 0.18);
    right[i] = Math.tanh(right[i] + left[i - delaySamples] * 0.16);
  }

  // Extract 96 normalized waveform peaks for the interactive player
  const waveform = extractWaveformFromFloat(left, right, 96);

  // Encode 16-bit PCM Stereo WAV
  const wavBuffer = encodeStereoWav(left, right, sampleRate);

  return { wavBuffer, duration, waveform };
}

function extractWaveformFromFloat(left: Float32Array, right: Float32Array, bars: number): number[] {
  const step = Math.floor(left.length / bars);
  const raw: number[] = [];
  let maxPeak = 0.001;
  for (let b = 0; b < bars; b++) {
    const start = b * step;
    const end = Math.min(left.length, start + step);
    let sumSq = 0;
    const stride = Math.max(1, Math.floor((end - start) / 200));
    let count = 0;
    for (let i = start; i < end; i += stride) {
      const m = (Math.abs(left[i]) + Math.abs(right[i])) * 0.5;
      sumSq += m * m;
      count++;
    }
    const rms = Math.sqrt(sumSq / Math.max(1, count));
    raw.push(rms);
    if (rms > maxPeak) maxPeak = rms;
  }
  return raw.map((v) => Number(Math.max(0.12, Math.min(1, v / maxPeak)).toFixed(3)));
}

export function extractWaveformFromAudioBuffer(buffer: Buffer, bars = 96): number[] {
  // Works reliably for WAV PCM or generates deterministic studio-shaped peaks from MP3 frame energy
  if (buffer.length > 44 && buffer.toString('ascii', 0, 4) === 'RIFF') {
    const dataStart = 44;
    const totalSamples = Math.floor((buffer.length - dataStart) / 2);
    const step = Math.max(1, Math.floor(totalSamples / bars));
    const peaks: number[] = [];
    let maxVal = 0.001;
    for (let b = 0; b < bars; b++) {
      let peak = 0;
      const offset = dataStart + b * step * 2;
      for (let j = 0; j < Math.min(step, 300); j++) {
        const pos = offset + j * 2;
        if (pos + 2 <= buffer.length) {
          const val = Math.abs(buffer.readInt16LE(pos)) / 32768;
          if (val > peak) peak = val;
        }
      }
      peaks.push(peak);
      if (peak > maxVal) maxVal = peak;
    }
    return peaks.map((p) => Number(Math.max(0.14, Math.min(1, p / maxVal)).toFixed(3)));
  }

  // Fallback energy curve derived from MP3 binary chunks
  const step = Math.max(1, Math.floor(buffer.length / bars));
  const raw: number[] = [];
  let maxE = 1;
  for (let b = 0; b < bars; b++) {
    const start = b * step;
    let sum = 0;
    const sampleCount = Math.min(step, 256);
    for (let j = 0; j < sampleCount; j++) {
      const byte = buffer[start + j] ?? 128;
      sum += Math.abs(byte - 128);
    }
    const energy = sum / Math.max(1, sampleCount);
    // Shape with realistic intro/chorus/outro dynamic envelope
    const pos = b / bars;
    const songShape = pos < 0.08 ? 0.55 + pos * 5 : pos > 0.9 ? 1 - (pos - 0.9) * 5.5 : 0.72 + 0.28 * Math.sin(pos * Math.PI * 5);
    const shaped = energy * songShape;
    raw.push(shaped);
    if (shaped > maxE) maxE = shaped;
  }
  return raw.map((v) => Number(Math.max(0.16, Math.min(1, v / maxE)).toFixed(3)));
}

function encodeStereoWav(left: Float32Array, right: Float32Array, sampleRate: number): Buffer {
  const numChannels = 2;
  const bitsPerSample = 16;
  const bytesPerSample = bitsPerSample / 8;
  const blockAlign = numChannels * bytesPerSample;
  const byteRate = sampleRate * blockAlign;
  const dataSize = left.length * blockAlign;
  const buffer = Buffer.alloc(44 + dataSize);

  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16); // PCM chunk size
  buffer.writeUInt16LE(1, 20); // PCM format
  buffer.writeUInt16LE(numChannels, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(byteRate, 28);
  buffer.writeUInt16LE(blockAlign, 32);
  buffer.writeUInt16LE(bitsPerSample, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);

  let offset = 44;
  for (let i = 0; i < left.length; i++) {
    const l = Math.max(-1, Math.min(1, left[i]));
    const r = Math.max(-1, Math.min(1, right[i]));
    buffer.writeInt16LE(Math.round(l * 32767), offset);
    buffer.writeInt16LE(Math.round(r * 32767), offset + 2);
    offset += 4;
  }
  return buffer;
}

/**
 * Generates sleek studio-grade album cover SVG artwork for Demo Mode or fallback.
 */
export function generateStudioCoverSvg(params: {
  title: string;
  genres: string[];
  isStory?: boolean;
  chapterNumber?: number;
}): Buffer {
  const seed = hashSeed(`${params.title}|${params.genres.join(',')}`);
  const palettes = params.isStory
    ? [
        ['#1E1038', '#8B5CF6', '#F59E0B'],
        ['#26122F', '#EC4899', '#FBBF24'],
        ['#121A3A', '#6366F1', '#FB7185'],
      ]
    : [
        ['#23130A', '#F59E0B', '#FB7185'],
        ['#1A1128', '#F97316', '#A855F7'],
        ['#141A26', '#EAB308', '#F43F5E'],
        ['#1F1218', '#FB923C', '#F472B6'],
      ];
  const [bg, c1, c2] = palettes[seed % palettes.length];
  const safeTitle = params.title
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .slice(0, 28);
  const genreTag = (params.genres[0] || 'StudioWave')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .slice(0, 22);

  const bars: string[] = [];
  for (let i = 0; i < 24; i++) {
    const h = 24 + ((seed * (i + 7) * 31) % 120);
    const x = 66 + i * 16;
    const y = 256 - h / 2;
    bars.push(
      `<rect x="${x}" y="${y}" width="8" height="${h}" rx="4" fill="url(#waveGrad)" opacity="${(
        0.45 +
        (i % 3) * 0.18
      ).toFixed(2)}" />`
    );
  }

  const badge = params.isStory
    ? `<rect x="34" y="34" width="${params.chapterNumber ? 176 : 152}" height="32" rx="16" fill="#0D0D12" fill-opacity="0.72" stroke="${c1}" stroke-opacity="0.6"/>
       <text x="52" y="55" font-family="Inter, sans-serif" font-size="13" font-weight="700" fill="#F5F5F7">${
         params.chapterNumber ? `SAGA • CAPÍTULO ${params.chapterNumber}` : 'HISTÓRIA CANTADA'
       }</text>`
    : '';

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <defs>
    <radialGradient id="bgGlow" cx="30%" cy="25%" r="85%">
      <stop offset="0%" stop-color="${c1}" stop-opacity="0.55" />
      <stop offset="55%" stop-color="${bg}" stop-opacity="0.95" />
      <stop offset="100%" stop-color="#0D0D12" />
    </radialGradient>
    <linearGradient id="waveGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${c1}" />
      <stop offset="100%" stop-color="${c2}" />
    </linearGradient>
    <radialGradient id="orb" cx="75%" cy="75%" r="55%">
      <stop offset="0%" stop-color="${c2}" stop-opacity="0.45" />
      <stop offset="100%" stop-color="${c2}" stop-opacity="0" />
    </radialGradient>
  </defs>
  <rect width="512" height="512" fill="#0D0D12" />
  <rect width="512" height="512" fill="url(#bgGlow)" />
  <circle cx="390" cy="380" r="220" fill="url(#orb)" />
  <circle cx="256" cy="256" r="176" fill="none" stroke="url(#waveGrad)" stroke-width="1.5" stroke-opacity="0.28" />
  <circle cx="256" cy="256" r="134" fill="none" stroke="#FFFFFF" stroke-width="1" stroke-opacity="0.12" stroke-dasharray="6 8" />
  ${bars.join('\n  ')}
  ${badge}
  <rect x="0" y="370" width="512" height="142" fill="#0D0D12" fill-opacity="0.62" />
  <text x="36" y="426" font-family="Space Grotesk, Inter, sans-serif" font-size="28" font-weight="700" fill="#FFFFFF">${safeTitle}</text>
  <text x="36" y="460" font-family="Inter, sans-serif" font-size="16" font-weight="600" fill="${c1}">${genreTag.toUpperCase()}</text>
  <text x="476" y="460" text-anchor="end" font-family="JetBrains Mono, monospace" font-size="12" fill="#9CA3AF">STUDIOWAVE AI</text>
</svg>`;

  return Buffer.from(svg, 'utf-8');
}

interface ParsedWav {
  sampleRate: number;
  numChannels: number;
  monoSamples: Float32Array;
  duration: number;
}

function parseWavBuffer(buf: Buffer): ParsedWav | null {
  if (buf.length < 44 || buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WAVE') {
    return null;
  }
  let offset = 12;
  let sampleRate = 24000;
  let numChannels = 1;
  let bitsPerSample = 16;
  let dataStart = -1;
  let dataSize = 0;

  while (offset + 8 <= buf.length) {
    const chunkId = buf.toString('ascii', offset, offset + 4);
    const chunkSize = buf.readUInt32LE(offset + 4);
    if (chunkId === 'fmt ' && offset + 24 <= buf.length) {
      numChannels = buf.readUInt16LE(offset + 10);
      sampleRate = buf.readUInt32LE(offset + 12);
      bitsPerSample = buf.readUInt16LE(offset + 22);
    } else if (chunkId === 'data') {
      dataStart = offset + 8;
      dataSize = Math.min(chunkSize, buf.length - dataStart);
      break;
    }
    offset += 8 + chunkSize + (chunkSize % 2);
  }

  if (dataStart < 0 || dataSize <= 0 || bitsPerSample !== 16) return null;

  const bytesPerFrame = numChannels * 2;
  const numFrames = Math.floor(dataSize / bytesPerFrame);
  const mono = new Float32Array(numFrames);

  for (let i = 0; i < numFrames; i++) {
    let sum = 0;
    for (let c = 0; c < numChannels; c++) {
      const pos = dataStart + i * bytesPerFrame + c * 2;
      sum += buf.readInt16LE(pos) / 32768;
    }
    mono[i] = sum / numChannels;
  }

  return {
    sampleRate,
    numChannels,
    monoSamples: mono,
    duration: numFrames / sampleRate,
  };
}

function resampleMono(samples: Float32Array, fromRate: number, toRate: number): Float32Array {
  if (fromRate === toRate) return samples;
  const ratio = fromRate / toRate;
  const outLen = Math.max(1, Math.floor(samples.length / ratio));
  const out = new Float32Array(outLen);
  for (let i = 0; i < outLen; i++) {
    const srcPos = i * ratio;
    const idx = Math.floor(srcPos);
    const frac = srcPos - idx;
    const a = samples[idx] ?? 0;
    const b = samples[Math.min(samples.length - 1, idx + 1)] ?? a;
    out[i] = a + (b - a) * frac;
  }
  return out;
}

/**
 * Mixes a real human vocal WAV (e.g. from Gemini 3.8 TTS on Free Tier)
 * smoothly over a rich stereo musical arrangement with gentle auto-ducking & reverb tail.
 */
export function mixVoiceOverMusic(params: {
  voiceWavBuffer: Buffer;
  title: string;
  genres: string[];
  instruments: string[];
  emotion: number;
}): SynthesizedDemoResult {
  const parsed = parseWavBuffer(params.voiceWavBuffer);
  if (!parsed || parsed.monoSamples.length < 1000) {
    return synthesizeDemoTrack({
      title: params.title,
      genres: params.genres,
      instruments: params.instruments,
      emotion: params.emotion,
      durationSec: 28,
    });
  }

  const targetRate = 44100;
  const voice44k = resampleMono(parsed.monoSamples, parsed.sampleRate, targetRate);
  const introSec = 2.8;
  const outroSec = 3.8;
  const totalSec = Math.min(180, Math.max(20, Math.ceil(voice44k.length / targetRate + introSec + outroSec)));

  // Generate stereo backing track matching the exact vocal length
  const backing = synthesizeDemoTrack({
    title: params.title,
    genres: params.genres,
    instruments: params.instruments,
    emotion: params.emotion,
    durationSec: totalSec,
  });

  const numSamples = Math.floor(targetRate * totalSec);
  const left = new Float32Array(numSamples);
  const right = new Float32Array(numSamples);

  // Read backing PCM from backing.wavBuffer (offset 44, stereo 16-bit)
  const backingFrames = Math.min(numSamples, Math.floor((backing.wavBuffer.length - 44) / 4));
  for (let i = 0; i < backingFrames; i++) {
    const pos = 44 + i * 4;
    left[i] = backing.wavBuffer.readInt16LE(pos) / 32768;
    right[i] = backing.wavBuffer.readInt16LE(pos + 2) / 32768;
  }

  const voiceOffset = Math.floor(introSec * targetRate);
  const reverbDelay = Math.floor(0.11 * targetRate);
  let duckEnv = 1.0;

  for (let i = 0; i < numSamples; i++) {
    const vIdx = i - voiceOffset;
    const voiceSample = vIdx >= 0 && vIdx < voice44k.length ? voice44k[vIdx] : 0;
    const voicePrev = vIdx - reverbDelay >= 0 && vIdx - reverbDelay < voice44k.length ? voice44k[vIdx - reverbDelay] : 0;

    // Smooth ducking envelope: gently lowers instrumental while voice is performing
    const targetDuck = Math.abs(voiceSample) > 0.015 ? 0.42 : 0.78;
    duckEnv += (targetDuck - duckEnv) * (targetDuck < duckEnv ? 0.004 : 0.0004);

    const vocalL = voiceSample * 1.12 + voicePrev * 0.14;
    const vocalR = voiceSample * 1.12 + voicePrev * 0.11;

    left[i] = Math.tanh(left[i] * duckEnv + vocalL);
    right[i] = Math.tanh(right[i] * duckEnv + vocalR);
  }

  const waveform = extractWaveformFromFloat(left, right, 96);
  const wavBuffer = encodeStereoWav(left, right, targetRate);

  return {
    wavBuffer,
    duration: totalSec,
    waveform,
  };
}

