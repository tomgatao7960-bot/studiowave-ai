/**
 * Prepares lyrics specifically for AI singing engines (ACE-Step v1.5 / HeartMuLa)
 * WITHOUT altering the lyrics displayed to the user in the UI/karaoke.
 *
 * Solves two major issues in Brazilian Portuguese sung stories:
 * 1. Word cutting / swallowing: strips speaker labels ("Voz 1 (Homem):"), markdown,
 *    inline stage directions "(risos)", and splits overly long lines so the singer
 *    never rushes or truncates phrases.
 * 2. Mispronunciations (e.g. "Shopee", "Thaís", "WhatsApp", "iPhone"): converts
 *    common foreign brands/loanwords and silent-H Brazilian names into natural
 *    Brazilian Portuguese phonetic spelling ONLY for the vocal synthesizer.
 */

function matchCase(original: string, target: string): string {
  if (!original) return target;
  if (original === original.toUpperCase() && original !== original.toLowerCase()) {
    return target.toUpperCase();
  }
  if (original[0] === original[0].toUpperCase()) {
    return target[0].toUpperCase() + target.slice(1);
  }
  return target;
}

/**
 * Replaces "reza" / "rezar" and all conjugations with "oração" / "orar"
 * preserving Portuguese grammar and capitalization (e.g. "minha reza" -> "minha oração",
 * "ele reza" -> "ele ora", "rezando" -> "orando", "rezar" -> "orar", "rezas" -> "orações").
 */
export function replaceRezaWithOracao(text: string): string {
  if (!text) return text;
  let out = text;

  // Verb forms first (unambiguous conjugations of "rezar")
  const verbMap: Array<[RegExp, string]> = [
    [/\brezando\b/gi, 'orando'],
    [/\brezar\b/gi, 'orar'],
    [/\brezei\b/gi, 'orei'],
    [/\brezou\b/gi, 'orou'],
    [/\brezaram\b/gi, 'oraram'],
    [/\brezava\b/gi, 'orava'],
    [/\brezavam\b/gi, 'oravam'],
    [/\brez[aá]vamos\b/gi, 'orávamos'],
    [/\brezarei\b/gi, 'orarei'],
    [/\brezar[aá]\b/gi, 'orará'],
    [/\brezar[aã]o\b/gi, 'orarão'],
    [/\brezarmos\b/gi, 'orarmos'],
    [/\brezasse\b/gi, 'orasse'],
    [/\brezassem\b/gi, 'orassem'],
    [/\brezemos\b/gi, 'oremos'],
    [/\brezem\b/gi, 'orem'],
    [/\breze\b/gi, 'ore'],
    [/\brezamos\b/gi, 'oramos'],
    [/\brezam\b/gi, 'oram'],
    [/\brezo\b/gi, 'oro'],
    [/\brezado\b/gi, 'orado'],
    [/\brezadas?\b/gi, 'oradas'],
  ];

  for (const [pattern, replacement] of verbMap) {
    out = out.replace(pattern, (m) => matchCase(m, replacement));
  }

  // Contextual 3rd-person singular verb "ele/ela/quem/você/gente/que/se/não/sempre reza" -> "ora"
  out = out.replace(
    /\b(ele|ela|voc[eê]|quem|a\s+gente|que|n[aã]o|sempre|hoje|agora|tamb[eé]m|j[aá]|s[oó]|s[oó]\s+quem|todo\s+mundo|m[aã]e|pai|filho|filha|igreja|povo|cora[cç][aã]o)\s+(reza)\b/gi,
    (_m, subj: string, word: string) => `${subj} ${matchCase(word, 'ora')}`
  );

  // Plural noun "rezas" -> "orações"
  out = out.replace(/\brezas\b/gi, (m) => matchCase(m, 'orações'));

  // Remaining noun "reza" -> "oração"
  out = out.replace(/\breza\b/gi, (m) => matchCase(m, 'oração'));

  return out;
}

export function mapLanguageToIsoCode(language?: string): string {
  const l = (language || '').toLowerCase();
  if (l.includes('ingl') || l === 'en') return 'en';
  if (l.includes('espanh') || l === 'es') return 'es';
  if (l.includes('ital') || l === 'it') return 'it';
  if (l.includes('franc') || l === 'fr') return 'fr';
  if (l.includes('japon') || l === 'ja') return 'ja';
  return 'pt';
}

const SECTION_MARKER_REGEX =
  /^\s*[*_`#]*\s*\[(?:intro|verso(?:\s*\d*)?|pr[eé]-?refr[aã]o|refr[aã]o(?:\s*final)?|ponte|solo(?:\s*instrumental)?|outro|final|verse(?:\s*\d*)?|pre-?chorus|chorus|bridge)\]\s*[*_`]*\s*$/im;

/**
 * Detects if the user already pasted a formatted song lyric (e.g. with [Verso 1]/[Refrão]
 * or poetic stanzas) instead of raw prose, so we NEVER let an AI rewrite their words.
 */
export function detectAlreadyStructuredLyrics(text: string): boolean {
  const trimmed = (text || '').trim();
  if (!trimmed) return false;
  if (SECTION_MARKER_REGEX.test(trimmed)) return true;

  const nonEmptyLines = trimmed
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (nonEmptyLines.length >= 6) {
    const shortLines = nonEmptyLines.filter((l) => l.length <= 72).length;
    if (shortLines / nonEmptyLines.length >= 0.78) return true;
  }
  return false;
}

/**
 * Cleans markdown wrappers (like `*[Verso 1]*`, `### Título`) and accidental chat preambles
 * (like "Entendi, deixei a letra assim:") while keeping 100% of the user's actual sung words untouched.
 */
export function cleanUserPastedLyrics(rawText: string): { title?: string; lyrics: string } {
  const rawLines = (rawText || '').split(/\r?\n/);
  let extractedTitle: string | undefined;
  const outLines: string[] = [];
  let seenFirstHeaderOrHeading = false;

  for (let i = 0; i < rawLines.length; i++) {
    const line = rawLines[i].trim();
    if (!line) {
      if (outLines.length > 0 && outLines[outLines.length - 1] !== '') outLines.push('');
      continue;
    }

    // Markdown heading like "### Meu Amor Dedicado" -> extract as title if at top
    const headingMatch = line.match(/^#{1,4}\s+(.+)$/);
    if (headingMatch && outLines.length === 0) {
      extractedTitle = headingMatch[1].replace(/[*_`]/g, '').trim();
      seenFirstHeaderOrHeading = true;
      continue;
    }

    // Strip accidental AI chat intro lines before the first heading/section (e.g. "Entendi, Roseli: ...")
    if (
      !seenFirstHeaderOrHeading &&
      outLines.length === 0 &&
      i <= 2 &&
      /^(?:entendi|claro|aqui\s+est[aá]|pronto|certo|perfeito|com\s+certeza|segue\s+a\s+letra)/i.test(line) &&
      (SECTION_MARKER_REGEX.test(rawText) || /^#{1,4}\s+/m.test(rawText))
    ) {
      continue;
    }

    // Normalize markdown-wrapped section tags like "*[Verso 1]*" or "**[Refrão final]**" -> "[Verso 1]"
    const wrappedTag = line.match(/^[*_`#\s]*(\[[^\]]+\])[*_`:\s]*$/);
    if (wrappedTag) {
      seenFirstHeaderOrHeading = true;
      outLines.push(wrappedTag[1]);
      continue;
    }

    // Preserve user's exact words, removing only stray markdown asterisks at edges
    outLines.push(line.replace(/^\*+|\*+$/g, '').trim());
  }

  let lyrics = outLines.join('\n').trim();
  if (lyrics && !/^\[/m.test(lyrics)) {
    lyrics = `[Verso 1]\n${lyrics}`;
  }
  return {
    title: extractedTitle,
    lyrics: replaceRezaWithOracao(lyrics),
  };
}

// Foreign brands, internet/tech terms, and Brazilian names frequently mispronounced by multilingual vocal models
const PT_BR_PHONETIC_REPLACEMENTS: Array<[RegExp, string]> = [
  // Shopping, apps & tech brands
  [/\bshopee\b/gi, 'Chópi'],
  [/\bshein\b/gi, 'Chêin'],
  [/\bifood\b/gi, 'Aifúdi'],
  [/\bwhatsapp\b/gi, 'Uatizápi'],
  [/\bwhats\b/gi, 'Uátis'],
  [/\biphone\b/gi, 'Aifône'],
  [/\byoutube\b/gi, 'Iutúbi'],
  [/\binstagram\b/gi, 'Instagrã'],
  [/\binsta\b/gi, 'Ínsta'],
  [/\btiktok\b/gi, 'Tiqui Tóqui'],
  [/\bnetflix\b/gi, 'Nétiflix'],
  [/\bspotify\b/gi, 'Espótifái'],
  [/\bfacebook\b/gi, 'Fêissibúqui'],
  [/\bgoogle\b/gi, 'Gúgou'],
  [/\bwi-?fi\b/gi, 'Uái Fái'],
  [/\bbluetooth\b/gi, 'Blutúfi'],
  [/\bchatgpt\b/gi, 'Cháti Gê Pê Tê'],
  [/\bfree\s*fire\b/gi, 'Fri Fáier'],
  [/\bminecraft\b/gi, 'Mainecréfti'],
  [/\broblox\b/gi, 'Róbloquis'],
  [/\bplaystation\b/gi, 'Plêistêichon'],
  [/\bxbox\b/gi, 'Équis Bóquis'],
  [/\bpix\b/gi, 'Píquis'],
  [/\buber\b/gi, 'Úber'],
  [/\bdelivery\b/gi, 'Delíveri'],
  [/\bstreaming\b/gi, 'Estrímin'],
  [/\bpodcast\b/gi, 'Pódiquésti'],
  [/\bonline\b/gi, 'Onlaine'],
  [/\boffline\b/gi, 'Ófilaine'],
  [/\bapp\b/gi, 'épi'],
  [/\bapps\b/gi, 'épis'],
  [/\bselfie\b/gi, 'sélfi'],
  [/\bcrush\b/gi, 'crâchi'],
  [/\bfake\b/gi, 'fêiqui'],
  [/\blive\b/gi, 'láivi'],
  [/\bshow\b/gi, 'chôu'],
  [/\bshows\b/gi, 'chôus'],
  [/\bplay\b/gi, 'plêi'],
  [/\bshopping\b/gi, 'chópin'],
  [/\bfeedback\b/gi, 'fidibéqui'],
  [/\bhome\s*office\b/gi, 'rôme ófissi'],
  [/\bweekend\b/gi, 'uíquendi'],
  [/\bworkout\b/gi, 'uórcauti'],
  [/\bfitness\b/gi, 'fítiness'],
  [/\bdj\b/gi, 'Didjêi'],
  [/\bok\b/gi, 'oquêi'],
  [/\bpc\b/gi, 'Pê Cê'],
  [/\btv\b/gi, 'Tê Vê'],

  // Brazilian names where silent 'h', 'th', 'ph', or missing accents cause foreign pronunciation
  [/\btha[ií]s\b/gi, 'Taís'],
  [/\bthays\b/gi, 'Taís'],
  [/\bthais\b/gi, 'Taís'],
  [/\bthiago\b/gi, 'Tiago'],
  [/\bthales\b/gi, 'Tales'],
  [/\bthayn[aá]\b/gi, 'Tainá'],
  [/\bthain[aá]\b/gi, 'Tainá'],
  [/\bthayane\b/gi, 'Taiane'],
  [/\bthaiane\b/gi, 'Taiane'],
  [/\bthayssa\b/gi, 'Taíssa'],
  [/\bmatheus\b/gi, 'Mateus'],
  [/\barthur\b/gi, 'Artur'],
  [/\braphael\b/gi, 'Rafael'],
  [/\bsophia\b/gi, 'Sofia'],
  [/\bnath[aá]lia\b/gi, 'Natália'],
  [/\bstephan(?:y|ie)\b/gi, 'Estéfani'],
  [/\bjonathan\b/gi, 'Jônatan'],
  [/\bjhonatan\b/gi, 'Jônatan'],
  [/\brhuan\b/gi, 'Ruan'],
  [/\bla[ií]s\b/gi, 'Laís'],
  [/\bra[ií]ssa\b/gi, 'Raíssa'],
  [/\bthatiane\b/gi, 'Tatiane'],
  [/\bthamires\b/gi, 'Tamires'],
  [/\bthayl[aá]\b/gi, 'Tailá'],
  [/\bthéo\b/gi, 'Téo'],
  [/\btheo\b/gi, 'Téo'],
  [/\bthomas\b/gi, 'Tomás'],
  [/\bthomaz\b/gi, 'Tomás'],
  [/\bwellington\b/gi, 'Uélinton'],
  [/\bwilliam\b/gi, 'Uíliam'],
  [/\bwesley\b/gi, 'Uéslei'],
  [/\bwendell\b/gi, 'Uêndel'],
  [/\bwallace\b/gi, 'Uálace'],
  [/\bwaldir\b/gi, 'Valdir'],
  [/\bwagner\b/gi, 'Vágner'],
  [/\bwalter\b/gi, 'Válter'],
  [/\bwanda\b/gi, 'Vanda'],
  [/\bwhindersson\b/gi, 'Uínderson'],

  // General Brazilian Portuguese silent-H patterns (e.g. any other Th+vowel / Ph+vowel name)
  [/\bTh([aeiouáéíóúâêôãõ])/g, 'T$1'],
  [/\bth([aeiouáéíóúâêôãõ])/g, 't$1'],
  [/\bPh([aeiouáéíóúâêôãõ])/g, 'F$1'],
  [/\bph([aeiouáéíóúâêôãõ])/g, 'f$1'],
];

/**
 * Applies phonetic Brazilian Portuguese spelling ONLY to text sent to the vocal engine.
 */
export function applyPortuguesePhonetics(text: string): string {
  let out = text;
  for (const [pattern, replacement] of PT_BR_PHONETIC_REPLACEMENTS) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

/**
 * Splits overly long sung lines (> 11 words) cleanly into two balanced lines
 * so ACE-Step / HeartMuLa never rushes or cuts off syllables at the end of a phrase.
 */
function splitLongSingableLine(line: string): string[] {
  const words = line.split(/\s+/).filter(Boolean);
  if (words.length <= 11) return [line];

  // Try splitting on a natural pause (comma / semicolon) near the middle first
  const mid = Math.floor(line.length / 2);
  let bestComma = -1;
  let bestDist = Infinity;
  for (let i = 0; i < line.length; i++) {
    if (line[i] === ',' || line[i] === ';' || line[i] === '—') {
      const dist = Math.abs(i - mid);
      if (dist < bestDist && i > 12 && i < line.length - 12) {
        bestDist = dist;
        bestComma = i;
      }
    }
  }
  if (bestComma !== -1) {
    const left = line.slice(0, bestComma).trim();
    const right = line.slice(bestComma + 1).trim();
    if (left && right) return [left, right];
  }

  // Otherwise split evenly by word count
  const half = Math.ceil(words.length / 2);
  return [words.slice(0, half).join(' '), words.slice(half).join(' ')];
}

/**
 * Cleans and normalizes lyrics for vocal synthesis (ACE-Step v1.5 / HeartMuLa):
 * - Canonical short section tags only ([Intro], [Verse], [Pre-Chorus], [Chorus], [Bridge], [Instrumental], [Outro])
 * - Removes speaker labels ("Voz 1 (Homem):", "Narrador:", "Mulher:")
 * - Removes inline parenthetical stage directions "(risadas)", markdown, and quotes
 * - Replaces hyphens inside compound words with spaces so syllables aren't clipped
 * - Applies Brazilian Portuguese phonetic spelling when language is Portuguese
 * - Splits overly long lines so no words are rushed or cut off
 */
export function prepareLyricsForVocalEngine(
  rawLyrics: string,
  options: {
    instrumentalOnly?: boolean;
    language?: string;
  } = {}
): string {
  if (options.instrumentalOnly) {
    return '[Instrumental]';
  }

  const iso = mapLanguageToIsoCode(options.language);
  const lines = (rawLyrics || '').split(/\r?\n/);
  const cleaned: string[] = [];

  for (const raw of lines) {
    // Strip markdown bold/italic/heading syntax
    let line = raw
      .replace(/^#+\s*/, '')
      .replace(/[*_`~]/g, '')
      .trim();

    if (!line) {
      if (cleaned.length > 0 && cleaned[cleaned.length - 1] !== '') {
        cleaned.push('');
      }
      continue;
    }

    // Skip pure stage direction lines like "(Violão dedilhado suave)"
    if (/^\(.*\)$/.test(line)) continue;

    // Canonicalize section markers — ALWAYS short & clean so ACE-Step NEVER sings them or drops the next line!
    const tagMatch = line.match(/^\[([^\]]+)\]$/);
    if (tagMatch) {
      const inner = tagMatch[1].toLowerCase();
      if (inner.includes('intro')) cleaned.push('[Intro]');
      else if (inner.includes('pré-refrão') || inner.includes('pre-refrao') || inner.includes('pre-chorus') || inner.includes('prechorus')) {
        cleaned.push('[Pre-Chorus]');
      } else if (inner.includes('refrão') || inner.includes('refrao') || inner.includes('chorus')) {
        cleaned.push('[Chorus]');
      } else if (inner.includes('ponte') || inner.includes('bridge')) {
        cleaned.push('[Bridge]');
      } else if (inner.includes('solo') || inner.includes('instrumental')) {
        cleaned.push('[Instrumental]');
      } else if (inner.includes('outro') || inner.includes('final')) {
        cleaned.push('[Outro]');
      } else {
        cleaned.push('[Verse]');
      }
      continue;
    }

    // Remove speaker labels like "Voz 1 (Homem):", "Voz 2:", "Homem:", "Mulher:", "Narrador:", "Coro:"
    line = line.replace(
      /^(?:voz\s*\d*|homem|mulher|narrador(?:a)?|cantor(?:a)?|coro|dueto|galera|todos|backing(?:\s+vocals)?)\s*(?:\([^)]*\))?\s*[:\-–—]\s*/i,
      ''
    );

    // Remove inline parenthetical cues like "(risos)", "(falado)", "(sussurrando)"
    line = line.replace(/\([^)]*\)/g, ' ');

    // Clean quotes, ellipsis, em-dashes, and stray symbols that trip vocal tokenizers
    line = line
      .replace(/["""''«»]/g, '')
      .replace(/\.{2,}/g, ',')
      .replace(/[—–]/g, ', ')
      // Turn compound hyphens (e.g. "plástico-bolha") into clean space so both halves are pronounced clearly
      .replace(/([A-Za-zÀ-ÿ])-([A-Za-zÀ-ÿ])/g, '$1 $2')
      .replace(/\s+/g, ' ')
      .replace(/\s+([,!?.;:])/g, '$1')
      .trim();

    if (!line) continue;

    // Apply Brazilian Portuguese phonetic spelling only for Portuguese vocals
    if (iso === 'pt') {
      line = replaceRezaWithOracao(line);
      line = applyPortuguesePhonetics(line);
    }

    // Split overly long lines so the vocalist breathes naturally and never cuts words
    const balancedLines = splitLongSingableLine(line);
    for (const part of balancedLines) {
      if (part.trim()) cleaned.push(part.trim());
    }
  }

  // Strip trailing empty lines
  while (cleaned.length > 0 && cleaned[cleaned.length - 1] === '') {
    cleaned.pop();
  }

  const joined = cleaned.join('\n').trim();
  if (!joined) {
    return '[Verse]\nUma nova canção nasce agora\n[Chorus]\nCantando com emoção e verdade';
  }
  return joined.slice(0, 4800);
}
