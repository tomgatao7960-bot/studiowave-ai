import { AudioFormat, VoiceConfig } from './types.js';
import { enforceMaxDurationLyrics, HARD_MAX_DURATION_SEC } from './promptBuilder.js';

const GENRE_EN_MAP: Record<string, string> = {
  'Sertanejo Raiz': 'traditional Brazilian sertanejo raiz, acoustic country viola',
  'Sertanejo Universitário': 'modern Brazilian sertanejo universitario, romantic pop country',
  MPB: 'MPB Brazilian popular music, sophisticated acoustic pop',
  Samba: 'Brazilian samba, joyful rhythmic percussion',
  Pagode: 'Brazilian pagode, cavaquinho groove',
  'Bossa Nova': 'smooth Brazilian bossa nova, nylon guitar jazz chords',
  Forró: 'Brazilian forro nordestino, lively accordion groove',
  Funk: 'Brazilian funk groove, energetic beat',
  Piseiro: 'Brazilian piseiro, upbeat accordion keyboard rhythm',
  'Sertanejo Romântico / Modão Apaixonado': 'passionate Brazilian romantic sertanejo modao ballad, heartfelt steel guitar, emotional accordion, lush warm chorus',
  'MPB Romântica': 'romantic Brazilian MPB love ballad, warm nylon guitar, tender piano, poetic intimate melody',
  'Brega Romântico Clássico': 'classic Brazilian romantic brega ballad, nostalgic sentimental melody, warm saxophone, emotional chorus',
  'Pagode Romântico (Anos 90)': 'classic 90s Brazilian romantic pagode love song, smooth cavaquinho, warm Rhodes keys, tender backing harmonies',
  'Seresta / Bolero Brasileiro': 'Brazilian romantic seresta and bolero, slow sensual acoustic guitar, velvet saxophone, nostalgic candlelight mood',
  'Forró Romântico / Das Antigas': 'classic 90s romantic Brazilian forro das antigas, sweet accordion, passionate melodic vocals, warm danceable love groove',
  'Arrocha Romântico / Sofrência': 'emotional Brazilian romantic arrocha sofrencia, passionate heartfelt vocals, slow swaying beat, expressive guitar and sax',
  'Pop Romântico Brasileiro (Balada)': 'Brazilian romantic pop love ballad, lush strings, grand piano, soaring heartfelt radio-ready chorus',
  'Bossa Nova Romântica': 'intimate romantic Brazilian bossa nova, warm nylon guitar jazz chords, soft brushed drums, tender sunset vibe',
  'Balada Pop Romântica (Power Ballad)': 'international romantic pop power ballad, grand piano intro swelling into soaring emotional chorus, lush orchestral strings',
  'Soft Rock Romântico (Anos 80/90)': 'classic 80s and 90s romantic soft rock love ballad, warm clean electric guitar arpeggios, emotional saxophone, heartfelt chorus',
  'R&B Slow Jam Romântico': 'smooth sensual R&B romantic slow jam, warm Rhodes electric piano, deep mellow bass, silky soulful vocals',
  'Soul Romântico / Motown Love': 'classic romantic soul and Motown love ballad, warm Hammond organ, tender brass swells, deeply soulful vocals',
  'Bolero & Balada Latina Romântica': 'classic Latin romantic bolero and Spanish love ballad, warm nylon requinto guitar, lush strings, passionate emotional vocal',
  'Balada Italiana Romântica': 'classic Italian romantic pop ballad, sweeping Mediterranean strings, grand piano, passionate dramatic vocal melody',
  'Chanson Francesa Romântica': 'romantic French chanson love ballad, warm Parisian accordion, nylon guitar, intimate poetic acoustic atmosphere',
  'Country Love Ballad': 'heartfelt American romantic country love ballad, warm acoustic steel guitar, pedal steel feel, tender emotional chorus',
  'Acoustic Love Song / Folk Romântico': 'intimate international acoustic indie-folk love song, fingerpicked acoustic guitar, warm cello, tender heartfelt storytelling',
  'Gospel Brasileiro': 'Brazilian contemporary gospel worship, emotional praise',
  'Louvor & Adoração (Worship)': 'emotional worship praise ballad, atmospheric soaring chorus',
  'Gospel Pentecostal': 'powerful Pentecostal Brazilian gospel praise, passionate choir energy',
  'Gospel Acústico': 'intimate acoustic gospel worship, warm organic arrangement',
  'Gospel Sertanejo': 'Brazilian sertanejo gospel, heartfelt acoustic country praise',
  'Gospel Pop / Contemporâneo': 'modern contemporary pop gospel, uplifting anthem',
  'Gospel Rock': 'Christian rock anthem, soaring electric guitars and drums',
  'Coral Gospel / Black Music': 'soulful black gospel choir, Hammond organ and R&B groove',
  'Hinos Clássicos / Harpa': 'classic Christian hymn arrangement, reverent grand piano and strings',
  'Zoeira / Tirando Onda': 'upbeat playful Brazilian comedy parody song, fun cheeky humorous party groove, lively festive energy',
  'Comédia Musical / Paródia': 'theatrical comedy musical parody, witty upbeat bouncy rhythm, fun playful brass and riffs',
  'Rock Cômico (Estilo Mamonas)': 'energetic Brazilian comedy rock like Mamonas Assassinas, fast fun punk-rock riffs with playful accordion twists',
  'Brega / Arrocha Zoeira': 'humorous upbeat Brazilian brega arrocha comedy groove, cheeky danceable synths and brass',
  'Sertanejo de Resenha / Cômico': 'fun upbeat Brazilian comedy sertanejo party song, lively accordion and steel guitar groove',
  'Pagode / Samba de Zoeira': 'joyful humorous Brazilian pagode and samba de roda party vibe, lively cavaquinho, pandeiro and cheering crowd',
  'Repente / Embolada Engraçada': 'fast witty Brazilian northeastern repente and embolada comedy rhythm, rhythmic acoustic storytelling',
  'Funk / Piseiro de Zoeira': 'funny bouncy Brazilian piseiro funk comedy party beat, catchy humorous hook',
  Pop: 'modern studio pop',
  Rock: 'classic melodic rock',
  'Heavy Metal': 'heavy metal, distorted electric guitars, driving drums',
  Blues: 'soulful blues, expressive guitar bends',
  Jazz: 'warm acoustic jazz',
  Soul: 'classic warm soul',
  'R&B': 'smooth contemporary R&B',
  'Hip-Hop/Rap': 'hip-hop rap beat, melodic flow',
  Reggae: 'warm reggae groove, offbeat guitar',
  Country: 'warm acoustic country',
  Folk: 'organic indie folk storytelling',
  Indie: 'warm indie alternative',
  House: 'melodic house electronic dance',
  Techno: 'driving melodic techno',
  Synthwave: '80s nostalgic synthwave, analog synths',
  'Lo-Fi': 'chill lo-fi beats, warm mellow chords',
  'Trilha Sonora Épica/Orquestral': 'cinematic epic orchestral film score, sweeping strings',
  'Acústico/Unplugged': 'unplugged live studio acoustic recording',
};

const INSTRUMENT_EN_MAP: Record<string, string> = {
  'Violão de Aço': 'steel-string acoustic guitar',
  'Violão de Nylon': 'warm nylon classical guitar',
  'Guitarra Limpa': 'clean electric guitar',
  'Guitarra Distorcida': 'overdriven electric guitar',
  'Baixo Elétrico': 'warm electric bass',
  'Contrabaixo Acústico': 'acoustic upright double bass',
  Violino: 'expressive violin',
  Violoncelo: 'rich emotional cello',
  Cavaquinho: 'Brazilian cavaquinho',
  'Viola Caipira': 'Brazilian ten-string viola caipira',
  'Piano de Cauda': 'grand piano',
  'Piano Elétrico (Rhodes)': 'warm Rhodes electric piano',
  'Órgão Hammond': 'warm Hammond organ',
  'Sintetizador Analógico': 'analog synthesizer pads',
  'Acordeon/Sanfona': 'expressive accordion sanfona',
  'Bateria Acústica': 'live acoustic drums',
  'Bateria Eletrônica (808)': '808 electronic drum beat',
  Cajón: 'acoustic cajon percussion',
  Pandeiro: 'Brazilian pandeiro',
  Surdo: 'Brazilian surdo bass drum',
  Congas: 'warm congas percussion',
  Saxofone: 'soulful saxophone',
  Trompete: 'warm brass trumpet',
  'Flauta Transversal': 'airy concert flute',
  Gaita: 'expressive harmonica',
};

const FORMATION_EN_MAP: Record<string, string> = {
  'Voz Masculina': 'natural male lead vocal',
  'Voz Feminina': 'natural female lead vocal',
  'Dueto (Homem + Mulher)': 'male and female vocal duet',
  'Coral/Gospel': 'lead vocal with rich gospel choir harmonies',
  'Banda com Backing Vocals': 'lead vocal with warm backing vocal harmonies',
  'Galera / Resenha com Risadas': 'energetic playful comedic lead singer with lively friends laughing, cheering and singing funny call-and-response backing vocals',
};

const TIMBRE_EN_MAP: Record<string, string> = {
  'Suave/Aveludada': 'silky smooth warm voice',
  'Rouca/Emocionada': 'emotional slightly raspy heartfelt voice',
  'Potente/Rasgada': 'powerful soaring passionate voice',
  'Grave Profundo': 'deep baritone rich voice',
  'Aguda Cristalina': 'clear bright crystalline high voice',
  'Sussurrada/Intimista': 'intimate soft breathy vocal',
  'Divertida/Tirando Onda': 'playful comedic teasing vocal, exaggerated cheerful expressive singing with witty smiles and lively humor',
  'Sarcástica/Deboche': 'cheeky sarcastic mocking theatrical comedic vocal delivery, witty ironic phrasing and playful swagger',
};

const LANG_EN_MAP: Record<string, string> = {
  'Português (Brasil)': 'Brazilian Portuguese vocals',
  Inglês: 'English vocals',
  Espanhol: 'Spanish vocals',
  Italiano: 'Italian vocals',
  Francês: 'French vocals',
  Japonês: 'Japanese vocals',
};

export interface HeartMulaRequest {
  genres: string[];
  instruments: string[];
  voice: VoiceConfig;
  instrumentalOnly: boolean;
  description?: string;
  lyrics: string;
  isStory?: boolean;
  storyTone?: string;
  storyArrangement?: 'cinematic' | 'intimate' | 'groove';
  durationSec?: number;
}

export interface HeartMulaResult {
  audioBuffer: Buffer;
  format: AudioFormat;
  estimatedDuration: number;
  modelUsed: string;
}

export function buildHeartMulaStyleTags(req: HeartMulaRequest): string {
  const tokens: string[] = [];

  // 1. Genres
  const mappedGenres = req.genres.map((g) => GENRE_EN_MAP[g] || g);
  if (mappedGenres.length > 0) {
    tokens.push(...mappedGenres);
  } else {
    tokens.push('Brazilian acoustic pop');
  }

  // 2. Voice or Instrumental
  if (req.instrumentalOnly) {
    tokens.push('purely instrumental, no vocals, no singing');
  } else {
    tokens.push(FORMATION_EN_MAP[req.voice.formation] || req.voice.formation);
    tokens.push(TIMBRE_EN_MAP[req.voice.timbre] || req.voice.timbre);
    tokens.push(LANG_EN_MAP[req.voice.language] || req.voice.language);
    if (req.voice.naturalness >= 75) {
      tokens.push('natural human singing, organic warm studio vocals');
    }
  }

  // 3. Instruments
  const mappedInsts = req.instruments.map((i) => INSTRUMENT_EN_MAP[i] || i);
  if (mappedInsts.length > 0) {
    tokens.push(...mappedInsts);
  }

  // 4. Mood / Emotion / Tempo
  if (req.voice.emotion >= 80) {
    tokens.push('deeply emotional, passionate soaring chorus, rich dynamics');
  } else if (req.voice.emotion >= 55) {
    tokens.push('warm heartfelt expressive groove');
  } else {
    tokens.push('calm intimate gentle tempo');
  }

  if (req.isStory) {
    const arr = req.storyArrangement || 'cinematic';
    if (arr === 'intimate') {
      tokens.push(
        'cinematic narrative storytelling song, crystal-clear lead vocal front and center, delicate sparse instruments breathing in sync with vocal phrasing, cohesive harmonic accompaniment, clean studio mix'
      );
    } else if (arr === 'groove') {
      tokens.push(
        'cinematic narrative storytelling song, tightly locked rhythmic groove between band and vocal melody, unified dynamic phrasing, crisp studio mix'
      );
    } else {
      tokens.push(
        'cinematic narrative storytelling song, tightly aligned vocal and instrumental dynamics, soft intimate accompaniment on verses swelling in unison with vocals into rich full-band choruses and emotional climax, clear front-and-center voice, cohesive studio arrangement'
      );
    }
  }

  const cappedSec = Math.max(30, Math.min(600, req.durationSec || 180));
  tokens.push(`duration up to ${cappedSec} seconds`);

  // Keep concise & clean for ACE-Step 1.5 / HeartMuLa conditioner (~600 chars max)
  return tokens.join(', ').slice(0, 620);
}

/**
 * Normalizes Portuguese section tags ([Verso 1], [Refrão], [Ponte], [Final])
 * to standard English structural markers HeartMuLa follows cleanly,
 * while stripping parenthetical stage directions so the singer doesn't sing "(Violão dedilhado)".
 */
export function normalizeLyricsForHeartMula(
  rawLyrics: string,
  instrumentalOnly: boolean,
  storyArrangement?: 'cinematic' | 'intimate' | 'groove'
): string {
  if (instrumentalOnly) {
    return '[Intro]\n[Instrumental]\n[Verse]\n[Chorus]\n[Outro]';
  }

  const lines = rawLyrics.split(/\r?\n/);
  const cleaned: string[] = [];
  const isCinematicStory = storyArrangement === 'cinematic';
  const isIntimateStory = storyArrangement === 'intimate';

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) {
      if (cleaned.length > 0 && cleaned[cleaned.length - 1] !== '') cleaned.push('');
      continue;
    }
    // Skip stage directions in parentheses so the vocalist doesn't sing them
    if (/^\(.*\)$/.test(line)) continue;

    const tagMatch = line.match(/^\[([^\]]+)\]$/);
    if (tagMatch) {
      const inner = tagMatch[1].toLowerCase();
      if (inner.includes('intro')) {
        cleaned.push(isCinematicStory || isIntimateStory ? '[Intro - gentle warm instrumental theme]' : '[Intro]');
      } else if (inner.includes('pré-refrão') || inner.includes('pre-refrao') || inner.includes('prechorus')) {
        cleaned.push(isCinematicStory ? '[Pre-Chorus - instruments building with vocal]' : '[Prechorus]');
      } else if (inner.includes('refrão') || inner.includes('refrao') || inner.includes('chorus')) {
        cleaned.push(
          isCinematicStory
            ? '[Chorus - full lush arrangement locked with vocal]'
            : isIntimateStory
            ? '[Chorus - warm harmonious accompaniment]'
            : '[Chorus]'
        );
      } else if (inner.includes('ponte') || inner.includes('bridge')) {
        cleaned.push(isCinematicStory ? '[Bridge - emotional climax instruments swelling with vocal]' : '[Bridge]');
      } else if (inner.includes('solo') || inner.includes('instrumental')) {
        cleaned.push('[Instrumental]');
      } else if (inner.includes('outro') || inner.includes('final')) {
        cleaned.push(isCinematicStory || isIntimateStory ? '[Outro - soft warm resolution]' : '[Outro]');
      } else {
        cleaned.push(
          isCinematicStory
            ? '[Verse - soft intimate accompaniment clear vocal]'
            : isIntimateStory
            ? '[Verse - delicate sparse accompaniment]'
            : '[Verse]'
        );
      }
      continue;
    }

    cleaned.push(line);
  }

  const joined = cleaned.join('\n').trim();
  if (!joined) {
    return '[Verse]\nUma nova canção nasce agora\n[Chorus]\nCantando com emoção e verdade';
  }
  return joined.slice(0, 4800);
}

function parseGradioSseComplete(sseText: string): unknown[] | null {
  const blocks = sseText.split(/\r?\n\r?\n/);
  for (let i = blocks.length - 1; i >= 0; i--) {
    const block = blocks[i];
    if (block.includes('event: error')) {
      const dataLine = block.split(/\r?\n/).find((l) => l.startsWith('data:'));
      const errDetail = dataLine ? dataLine.slice(5).trim() : 'Erro no servidor Gradio';
      throw new Error(`HeartMuLa Space erro: ${errDetail}`);
    }
    if (block.includes('event: complete')) {
      const dataLine = block.split(/\r?\n/).find((l) => l.startsWith('data:'));
      if (dataLine) {
        return JSON.parse(dataLine.slice(5).trim()) as unknown[];
      }
    }
  }
  return null;
}

async function callGradioSpace(
  baseUrl: string,
  endpointName: string,
  dataArgs: unknown[],
  timeoutMs = 240_000,
  hfToken?: string
): Promise<{ audioUrl: string }> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (hfToken?.trim()) {
    headers.Authorization = `Bearer ${hfToken.trim()}`;
  }

  const postRes = await fetch(`${baseUrl}/gradio_api/call/${endpointName}`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ data: dataArgs }),
    signal: AbortSignal.timeout(30_000),
  });

  if (!postRes.ok) {
    const txt = await postRes.text().catch(() => postRes.statusText);
    throw new Error(`HTTP ${postRes.status} em ${baseUrl}: ${txt.slice(0, 180)}`);
  }

  const { event_id } = (await postRes.json()) as { event_id?: string };
  if (!event_id) {
    throw new Error(`Gradio Space ${baseUrl} não retornou event_id.`);
  }

  const sseHeaders: Record<string, string> = {};
  if (hfToken?.trim()) sseHeaders.Authorization = `Bearer ${hfToken.trim()}`;

  const sseRes = await fetch(`${baseUrl}/gradio_api/call/${endpointName}/${event_id}`, {
    headers: sseHeaders,
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!sseRes.ok) {
    throw new Error(`Falha ao aguardar resultado SSE (${sseRes.status}) em ${baseUrl}`);
  }

  const sseText = await sseRes.text();
  const parsed = parseGradioSseComplete(sseText);
  if (!parsed || parsed.length === 0) {
    throw new Error(`Resposta vazia do Gradio Space ${baseUrl}.`);
  }

  const fileObj = parsed[0] as { url?: string; path?: string } | string | null;
  if (!fileObj) {
    const note = typeof parsed[1] === 'string' ? parsed[1].replace(/\s+/g, ' ').slice(0, 180) : '';
    throw new Error(`Limite/recusa em ${baseUrl}${note ? `: ${note}` : ' (sem áudio retornado)'}`);
  }

  let audioUrl = '';
  if (typeof fileObj === 'string') {
    audioUrl = fileObj.startsWith('http') ? fileObj : `${baseUrl}/gradio_api/file=${fileObj}`;
  } else if (fileObj.url) {
    audioUrl = fileObj.url;
  } else if (fileObj.path) {
    audioUrl = `${baseUrl}/gradio_api/file=${fileObj.path}`;
  }

  if (!audioUrl) {
    throw new Error(`URL de áudio não encontrada na resposta de ${baseUrl}.`);
  }

  return { audioUrl };
}

function estimateDurationFromBuffer(buffer: Buffer, format: AudioFormat): number {
  if (format === 'wav' && buffer.length > 44 && buffer.toString('ascii', 0, 4) === 'RIFF') {
    const byteRate = buffer.readUInt32LE(28);
    const dataSize = buffer.readUInt32LE(40);
    if (byteRate > 0) return Math.max(10, Math.round(dataSize / byteRate));
  }
  // HeartMuLa MP3s are ~128-192 kbps (~16-24 KB/s)
  return Math.max(20, Math.min(300, Math.round(buffer.length / 20000)));
}

/**
 * Generates a REAL full song with human singing vocals & instruments for FREE
 * via HeartMuLa official Hugging Face Space (with automatic mirror failover).
 */
export async function generateMusicWithHeartMuLa(
  req: HeartMulaRequest,
  onProgress?: (label: string) => void,
  preferredServer: 'official' | 'mirror' = 'mirror',
  hfToken?: string
): Promise<HeartMulaResult> {
  const cappedDuration = Math.max(30, Math.min(HARD_MAX_DURATION_SEC, req.durationSec || HARD_MAX_DURATION_SEC));
  // Empirically proven ZeroGPU free limit: 90s music = ~154s GPU (< 180s max)! Avoids "ZeroGPU illegal duration" error!
  const zeroGpuSafeDuration = Math.max(35, Math.min(90, cappedDuration));
  const safeReq = { ...req, durationSec: cappedDuration };
  const styleTags = buildHeartMulaStyleTags(safeReq);
  // Keep lyrics strictly <= 820 chars so both HeartMuLa servers accept reliably
  const guarded = enforceMaxDurationLyrics(req.lyrics, Math.min(cappedDuration, 140), 820);
  const lyrics = normalizeLyricsForHeartMula(guarded.trimmedLyrics, req.instrumentalOnly).slice(0, 840);

  const officialAttempt = {
    name: 'heartmula-official',
    run: () =>
      callGradioSpace(
        'https://heartmula-heartmula.hf.space',
        'generate',
        [styleTags, lyrics],
        240_000,
        hfToken
      ),
  };
  const mirrorAttempt = {
    name: 'heartmula-mirror',
    run: () =>
      callGradioSpace(
        'https://mrfakename-heartmula.hf.space',
        'generate_music',
        [lyrics, styleTags, zeroGpuSafeDuration, 1.0, 50, 1.5],
        240_000,
        hfToken
      ),
  };

  const attempts =
    preferredServer === 'mirror'
      ? [mirrorAttempt, officialAttempt]
      : [officialAttempt, mirrorAttempt];

  let lastErr: Error | null = null;

  for (let i = 0; i < attempts.length; i++) {
    const attempt = attempts[i];
    try {
      onProgress?.(
        i === 0
          ? 'Compondo música real com voz humana cantando (HeartMuLa AI)...'
          : 'Tentando servidor espelho HeartMuLa para gerar sua música cantada...'
      );
      const { audioUrl } = await attempt.run();

      onProgress?.('Baixando master estéreo cantado para o seu computador...');
      const dl = await fetch(audioUrl, { signal: AbortSignal.timeout(60_000) });
      if (!dl.ok) {
        throw new Error(`Falha ao baixar áudio gerado (${dl.status})`);
      }
      const audioBuffer = Buffer.from(await dl.arrayBuffer());
      if (audioBuffer.length < 4096) {
        throw new Error('Áudio retornado pelo HeartMuLa está vazio.');
      }

      const contentType = dl.headers.get('content-type') || '';
      const format: AudioFormat =
        contentType.includes('wav') || audioUrl.toLowerCase().endsWith('.wav') ? 'wav' : 'mp3';

      return {
        audioBuffer,
        format,
        estimatedDuration: estimateDurationFromBuffer(audioBuffer, format),
        modelUsed: attempt.name === 'heartmula-official' ? 'HeartMuLa AI (Real)' : 'HeartMuLa AI v2 (Real)',
      };
    } catch (err) {
      lastErr = err as Error;
      console.warn(`[StudioWave] ${attempt.name} falhou:`, lastErr.message);
    }
  }

  throw new Error(
    `Não foi possível gerar no HeartMuLa agora (${lastErr?.message || 'servidor ocupado'}). Tente novamente em alguns segundos.`
  );
}
