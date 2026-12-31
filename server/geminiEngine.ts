import { GoogleGenAI } from '@google/genai';
import {
  AppSettings,
  AudioFormat,
  LyricVariation,
  SagaChapterPlan,
  SagaPlanResponse,
  SyncedLyricLine,
  VoiceConfig,
} from './types.js';
import { DEFAULT_VOICE, estimateSyncedLyrics } from './promptBuilder.js';
import { cleanUserPastedLyrics, detectAlreadyStructuredLyrics, replaceRezaWithOracao } from './lyricsPronunciation.js';

function createClient(apiKey: string) {
  return new GoogleGenAI({
    apiKey,
    httpOptions: { apiVersion: 'v1beta', timeout: 300_000 },
  });
}

const TEXT_MODELS_CASCADE = ['gemini-helium', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'] as const;

async function generateTextWithCascade(apiKey: string, prompt: string): Promise<string> {
  const ai = createClient(apiKey);
  let lastErr: Error | null = null;
  for (const model of TEXT_MODELS_CASCADE) {
    try {
      const resp = await ai.interactions.create({ model, input: prompt });
      if (resp?.output_text) return resp.output_text;
    } catch (err) {
      lastErr = err as Error;
      console.warn(`[StudioWave] ${model} indisponível (${lastErr.message.slice(0, 90)}), tentando próximo modelo...`);
    }
  }
  throw lastErr || new Error('Nenhum modelo de texto Gemini respondeu.');
}

function extractJsonBlock<T>(text: string): T | null {
  if (!text) return null;
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : text.trim();
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    return JSON.parse(candidate.slice(start, end + 1)) as T;
  } catch {
    return null;
  }
}

export interface AutoSongConcept {
  title: string;
  description: string;
  genres: string[];
  instruments: string[];
  voice: VoiceConfig;
  negativePrompt: string;
  lyrics: string;
}

const OFFLINE_AUTO_CONCEPTS: AutoSongConcept[] = [
  {
    title: 'Café na Varanda de Minas',
    description:
      'Uma balada calorosa de MPB com toque de Sertanejo Raiz sobre reencontros de fim de tarde, cheiro de chuva no quintal e paz de espírito.',
    genres: ['MPB', 'Sertanejo Raiz', 'Acústico/Unplugged'],
    instruments: ['Violão de Aço', 'Viola Caipira', 'Acordeon/Sanfona', 'Baixo Elétrico', 'Cajón'],
    voice: {
      formation: 'Voz Masculina',
      timbre: 'Rouca/Emocionada',
      emotion: 76,
      naturalness: 97,
      language: 'Português (Brasil)',
    },
    negativePrompt: 'sem autotune excessivo, sem voz metálica, sem bateria eletrônica',
    lyrics: `[Intro]
(Violão de aço dedilhado suave e sanfona ao fundo)

[Verso 1]
A chuva fina cai no telhado devagar
O bule quente acorda o silêncio do lugar
Tua risada antiga ainda mora nesse chão
Como um verso que não sai do coração

[Pré-Refrão]
O tempo corre lá fora sem olhar pra trás
Mas aqui dentro a gente sabe onde está a paz

[Refrão]
Serve um café na varanda, deixa a tarde passar
Conta de novo aquela história que me faz sonhar
Com viola no peito e o vento a soprar
Nosso amor é estrada que sempre volta pro lar

[Verso 2]
As fotos na estante guardam cada estação
Os sonhos que plantamos com a própria mão
Se o mundo pesa muito e a noite escurecer
É na tua voz serena que eu volto a renascer

[Solo Instrumental]
(Solo expressivo de viola caipira respondido pela sanfona)

[Ponte]
Não precisa de pressa, nem de palco ou neon
Basta o som da tua voz afinando o meu tom

[Refrão]
Serve um café na varanda, deixa a tarde passar
Conta de novo aquela história que me faz sonhar
Com viola no peito e o vento a soprar
Nosso amor é estrada que sempre volta pro lar

[Outro]
(Violão desacelerando até o acorde final caloroso)`,
  },
  {
    title: 'Neon Sobre o Asfalto Molhado',
    description:
      'Synthwave cinematográfico misturado com Pop Brasileiro moderno, falando sobre dirigir à meia-noite deixando o passado para trás e abraçando um novo começo.',
    genres: ['Synthwave', 'Pop', 'Indie'],
    instruments: ['Sintetizador Analógico', 'Guitarra Limpa', 'Baixo Elétrico', 'Bateria Acústica', 'Saxofone'],
    voice: {
      formation: 'Voz Feminina',
      timbre: 'Suave/Aveludada',
      emotion: 82,
      naturalness: 94,
      language: 'Português (Brasil)',
    },
    negativePrompt: 'sem voz robotizada, sem distorção estridente',
    lyrics: `[Intro]
(Arpejo de sintetizador analógico quente com saxofone distante)

[Verso 1]
Meia-noite acende o vidro do retrovisor
Cada farol na avenida pinta uma nova cor
O rádio toca baixo o que eu não disse ontem
Mas o vento na janela já mudou o horizonte

[Pré-Refrão]
Não vou guardar o medo no banco de trás
O que não coube em mim já não importa mais

[Refrão]
Sob o neon no asfalto molhado eu vou seguir
Sem olhar o relógio, pronta pra existir
O coração acelera no compasso da luz
Nessa estrada aberta onde o sonho conduz

[Verso 2]
As sombras da cidade ficam pequenas no olhar
Cada esquina guarda um novo jeito de cantar
E o peito que apertava agora aprende a voar

[Solo]
(Solo emocional de saxofone sobre base de sintetizador analógico)

[Ponte]
Deixa a chuva lavar o que ficou pra trás
Hoje a noite é inteira e eu sou muito mais

[Refrão]
Sob o neon no asfalto molhado eu vou seguir
Sem olhar o relógio, pronta pra existir
O coração acelera no compasso da luz
Nessa estrada aberta onde o sonho conduz

[Outro]
(Fade suave de sintetizador e pulso de baixo)`,
  },
  {
    title: 'Estrela de Papel no Sertão',
    description:
      'Um dueto emocionante de Forró acústico com Bossa Nova sobre dois apaixonados separados pela distância que se encontram sob o céu estrelado.',
    genres: ['Forró', 'Bossa Nova', 'MPB'],
    instruments: ['Acordeon/Sanfona', 'Violão de Nylon', 'Contrabaixo Acústico', 'Pandeiro', 'Flauta Transversal'],
    voice: {
      formation: 'Dueto (Homem + Mulher)',
      timbre: 'Suave/Aveludada',
      emotion: 78,
      naturalness: 98,
      language: 'Português (Brasil)',
    },
    negativePrompt: 'sem bateria eletrônica pesada, sem voz sintética',
    lyrics: `[Intro]
(Flauta transversal e violão de nylon em balanço suave)

[Verso 1]
Dobrei uma estrela feita de papel de pão
Escrevi teu nome inteiro dentro da canção
Mandei pelo vento norte pra te encontrar
Onde o sol se esconde antes de descansar

[Verso 2]
Recebi teu verso perto do entardecer
A sanfona abriu o fole só pra te dizer
Que a saudade vira dança quando existe amor
E o sertão inteiro brota em forma de flor

[Refrão]
Vem dançar comigo debaixo desse céu
Nosso abraço é abrigo, é verso e cordel
Se a distância tenta separar nós dois
A música aproxima o antes e o depois

[Solo]
(Diálogo alegre entre acordeon e flauta transversal)

[Ponte]
Quando a lua sobe alta sobre o chapadão
Tua mão na minha mão é a minha direção

[Refrão]
Vem dançar comigo debaixo desse céu
Nosso abraço é abrigo, é verso e cordel
Se a distância tenta separar nós dois
A música aproxima o antes e o depois

[Final]
(Acordeon suave fechando em uníssono com o violão de nylon)`,
  },
  {
    title: 'O Último Farol da Tempestade',
    description:
      'Rock épico com arranjo orquestral intenso sobre coragem, resiliência e manter a luz acesa mesmo nos dias mais difíceis.',
    genres: ['Rock', 'Trilha Sonora Épica/Orquestral'],
    instruments: ['Guitarra Distorcida', 'Piano de Cauda', 'Violino', 'Violoncelo', 'Bateria Acústica', 'Baixo Elétrico'],
    voice: {
      formation: 'Banda com Backing Vocals',
      timbre: 'Potente/Rasgada',
      emotion: 92,
      naturalness: 95,
      language: 'Português (Brasil)',
    },
    negativePrompt: 'sem autotune robótico, sem timbre plástico',
    lyrics: `[Intro]
(Piano de cauda solitário crescendo com violoncelo e trovão suave)

[Verso 1]
As ondas sobem altas contra o cais de pedra fria
O céu fechou as portas bem no meio do meu dia
Mas existe uma chama que o vento não apagou
Pulsando aqui por dentro, lembrando quem eu sou

[Pré-Refrão]
Mesmo se o mapa se perder na escuridão
Eu sigo o batimento firme do meu coração

[Refrão]
Eu sou o último farol no meio da tempestade
A voz que não se cala diante da adversidade
Pode o mar rugir inteiro, eu não vou recuar
A luz que eu carrego vai atravessar o mar

[Solo Instrumental]
(Guitarra distorcida épica acompanhada por cordas orquestrais)

[Ponte]
Cada cicatriz virou um degrau pra subir
E o amanhã já nasce só de eu não desistir

[Refrão]
Eu sou o último farol no meio da tempestade
A voz que não se cala diante da adversidade
Pode o mar rugir inteiro, eu não vou recuar
A luz que eu carrego vai atravessar o mar

[Outro]
(Cordas sustentadas e nota final de piano em paz)`,
  },
];

let offlineIndex = 0;

export async function generateAutoConcept(
  settings: AppSettings,
  preferredLanguage = 'Português (Brasil)',
  moodHint?: string
): Promise<AutoSongConcept> {
  if (!settings.geminiApiKey) {
    const picked = OFFLINE_AUTO_CONCEPTS[offlineIndex % OFFLINE_AUTO_CONCEPTS.length];
    offlineIndex++;
    return {
      ...picked,
      voice: { ...picked.voice, language: preferredLanguage || picked.voice.language },
    };
  }

  try {
    const prompt = `Você é um produtor musical premiado e compositor profissional.
Crie uma ideia ORIGINAL, surpreendente e emocionalmente cativante para uma música completa em ${preferredLanguage}.
${moodHint ? `Clima ou direção desejada: ${moodHint}.` : 'Escolha livremente um gênero brasileiro ou internacional marcante, podendo combinar até 2 ou 3 estilos com bom gosto.'}
REGRA DE VOCABULÁRIO OBRIGATÓRIA: NUNCA use as palavras "reza", "rezar", "rezo", "rezando" ou variações — use SEMPRE "oração", "orar", "oro", "orando".

Retorne APENAS um JSON válido neste formato exato:
{
  "title": "Título poético e memorável",
  "description": "Descrição curta em 1-2 frases da atmosfera, história e arranjo",
  "genres": ["Gênero 1", "Gênero 2"],
  "instruments": ["Instrumento 1", "Instrumento 2", "Instrumento 3", "Instrumento 4"],
  "voice": {
    "formation": "Voz Masculina | Voz Feminina | Dueto (Homem + Mulher) | Coral/Gospel | Banda com Backing Vocals",
    "timbre": "Suave/Aveludada | Rouca/Emocionada | Potente/Rasgada | Grave Profundo | Aguda Cristalina | Sussurrada/Intimista",
    "emotion": 75,
    "naturalness": 96,
    "language": "${preferredLanguage}"
  },
  "negativePrompt": "sem autotune excessivo, sem voz metálica",
  "lyrics": "Letra completa e cantável com tags [Intro], [Verso 1], [Pré-Refrão], [Refrão], [Verso 2], [Solo Instrumental], [Ponte], [Refrão], [Final]"
}`;
    const outputText = await generateTextWithCascade(settings.geminiApiKey, prompt);
    const parsed = extractJsonBlock<AutoSongConcept>(outputText);
    if (parsed && parsed.title && parsed.lyrics) {
      return {
        title: replaceRezaWithOracao(parsed.title),
        description: replaceRezaWithOracao(parsed.description || 'Composição original gerada pelo StudioWave AI'),
        genres: Array.isArray(parsed.genres) && parsed.genres.length ? parsed.genres : ['MPB', 'Pop'],
        instruments:
          Array.isArray(parsed.instruments) && parsed.instruments.length
            ? parsed.instruments
            : ['Violão de Aço', 'Piano de Cauda', 'Baixo Elétrico', 'Bateria Acústica'],
        voice: {
          ...DEFAULT_VOICE,
          ...(parsed.voice || {}),
          language: preferredLanguage,
        },
        negativePrompt: parsed.negativePrompt || 'sem autotune excessivo, sem voz metálica',
        lyrics: replaceRezaWithOracao(parsed.lyrics),
      };
    }
  } catch (err) {
    console.warn('[StudioWave] Gemini auto concept fallback:', (err as Error).message);
  }

  const picked = OFFLINE_AUTO_CONCEPTS[offlineIndex % OFFLINE_AUTO_CONCEPTS.length];
  offlineIndex++;
  return { ...picked, voice: { ...picked.voice, language: preferredLanguage } };
}

export async function generateLyricsFromBrief(
  settings: AppSettings,
  params: {
    prompt: string;
    genres: string[];
    instruments: string[];
    voice: VoiceConfig;
    isStory?: boolean;
    storyTone?: string;
    storyFidelity?: 'exact' | 'faithful' | 'creative';
  }
): Promise<{ title: string; lyrics: string }> {
  const brief = params.prompt.trim() || 'Uma canção emocionante sobre sonhos e superação';
  const genresText = params.genres.join(', ') || 'MPB';
  const lang = params.voice.language || 'Português (Brasil)';
  const fidelity = params.storyFidelity || 'faithful';

  // If user requested exact mode OR pasted already-formatted lyrics in faithful mode, preserve verbatim!
  if (
    params.isStory &&
    (fidelity === 'exact' || (fidelity === 'faithful' && detectAlreadyStructuredLyrics(brief)))
  ) {
    const cleaned = cleanUserPastedLyrics(brief);
    return {
      title: replaceRezaWithOracao(
        cleaned.title || brief.split(/[,.!?\n]/)[0].trim().slice(0, 38) || 'História Cantada'
      ),
      lyrics: cleaned.lyrics,
    };
  }

  if (!settings.geminiApiKey) {
    const cleanTitle = brief.split(/[,.!?]/)[0].trim().slice(0, 38) || 'Canção Original';
    const storyHeader = params.isStory ? '[Intro]\n(Narração musical suave abrindo a história)\n\n[Capítulo 1 - Verso 1]' : '[Intro]\n(Arranjo instrumental de abertura)\n\n[Verso 1]';
    const fallbackLyrics = `${storyHeader}
${brief.slice(0, 120)}
Cada detalhe ecoa na melodia que vai nascer
O vento traz memórias que o peito sabe reconhecer
E o som dos instrumentos ajuda a alma a florescer

[Pré-Refrão]
Quando a música começa, o tempo para de correr
E tudo o que sentimos ganha força pra viver

[Refrão]
Canta comigo essa história que brilha no ar
Com voz de verdade, feita pra emocionar
Cada acorde guarda a chama do que nos faz sonhar
Em ${genresText}, nossa canção vai ecoar

[Verso 2]
No meio do caminho a virada se revelou
A coragem cresceu firme onde a dúvida morou
E cada passo dado acendeu um novo olhar
Transformando a saudade em motivo pra cantar

[Solo Instrumental]
(Solo expressivo com ${params.instruments.slice(0, 2).join(' e ') || 'violão e piano'})

[Ponte]
Não há distância que apague o que é verdadeiro
Essa melodia vai durar o tempo inteiro

[Refrão]
Canta comigo essa história que brilha no ar
Com voz de verdade, feita pra emocionar
Cada acorde guarda a chama do que nos faz sonhar
Em ${genresText}, nossa canção vai ecoar

[Outro]
(Acordes finais diminuindo suavemente até o silêncio)`;

    return { title: cleanTitle, lyrics: fallbackLyrics };
  }

  try {
    const ai = createClient(settings.geminiApiKey);
    const fidelityBlock =
      fidelity === 'creative'
        ? `- Pode expandir criativamente a história, mantendo os personagens, nomes e ideia central.`
        : `- REGRA DE FIDELIDADE MÁXIMA (CRÍTICO): MANTENHA O MÁXIMO POSSÍVEL DAS PALAVRAS, FRASES, NOMES E SENTIDO EXATO DO TEXTO ENVIADO PELO USUÁRIO!
- PROIBIDO inventar fatos, personagens, lugares ou metáforas aleatórias que mudem o sentido do que o usuário escreveu!
- Reaproveite literalmente as frases mais fortes do texto original, fazendo apenas ajustes mínimos de ritmo e rima leve para ficar gostoso de cantar, respeitando a ordem exata da história.`;

    const storyInstruction = params.isStory
      ? `IMPORTANTE — MODO HISTÓRIA CANTADA (${params.storyTone || 'Emocionante'}):
Adapte o texto enviado em uma MÚSICA NARRATIVA FIEL com DICÇÃO PERFEITA e ALINHAMENTO MUSICAL IMPECÁVEL:
${fidelityBlock}
- Use versos CURTOS e CLAROS (5 a 9 palavras por linha, 8 a 11 sílabas poéticas, em estrofes de 4 linhas) para que o cantor nunca atropele nem corte nenhuma palavra;
- NUNCA escreva rótulos de falante como "Voz 1 (Homem):", "Mulher:", "Narrador:" nem rubricas entre parênteses no meio dos versos — coloque APENAS o texto que será cantado;
- Evite excesso de aspas, reticências ou palavras hifenizadas longas;
- Estruture com tags simples: [Intro], [Verso 1], [Pré-Refrão], [Refrão], [Verso 2], [Solo Instrumental], [Ponte], [Refrão] e [Outro].`
      : `Escreva uma letra profissional, poética e natural de cantar (versos curtos de 5 a 9 palavras, rimas orgânicas e refrão marcante, sem rótulos como "Voz 1:" nem rubricas no meio das estrofes).`;

    const isComedy =
      params.genres.some((g) => /zoeira|comédia|cômico|paródia|engraçada|resenha/i.test(g)) ||
      /tirando onda|deboche|zoeira|comédia|risadas/i.test(
        `${params.voice.timbre} ${params.voice.formation} ${params.storyTone || ''}`
      );

    const comedyRule = isComedy
      ? `\nESTILO HUMOR / ZOEIRA ATIVADO: Escreva uma letra HILÁRIA, criativa, leve e super divertida tirando onda de forma bem-humorada (estilo Mamonas Assassinas / resenha brasileira), com rimas engraçadas, exageros cômicos e refrão chiclete pra todo mundo rir junto!`
      : '';

    const instruction = `Você é um letrista profissional de estúdio.
${storyInstruction}${comedyRule}
REGRA DE VOCABULÁRIO OBRIGATÓRIA: NUNCA use as palavras "reza", "rezar", "rezo", "rezando" ou variações — use SEMPRE "oração", "orar", "oro", "orando".

Idioma obrigatório da letra: ${lang}
Estilo musical: ${genresText}
Instrumentos: ${params.instruments.join(', ') || 'Banda completa'}
Voz: ${params.voice.formation} (${params.voice.timbre}), emoção ${params.voice.emotion}/100.

Pedido / História do usuário:
"""
${brief}
"""

Retorne APENAS um JSON válido:
{
  "title": "Título marcante da música",
  "lyrics": "Letra completa usando tags estruturais [Intro], [Verso 1], [Pré-Refrão], [Refrão], [Verso 2], [Solo], [Ponte], [Refrão], [Outro]"
}`;

    const outputText = await generateTextWithCascade(settings.geminiApiKey, instruction);
    const parsed = extractJsonBlock<{ title: string; lyrics: string }>(outputText);
    if (parsed?.lyrics) {
      return {
        title: replaceRezaWithOracao(parsed.title || 'Nova Composição'),
        lyrics: replaceRezaWithOracao(parsed.lyrics),
      };
    }
  } catch (err) {
    console.warn('[StudioWave] Gemini lyrics fallback:', (err as Error).message);
  }

  return {
    title: brief.slice(0, 36) || 'Nova Música',
    lyrics: `[Intro]\n\n[Verso 1]\n${brief}\n\n[Refrão]\nUma canção feita sob medida pra ficar na memória\n\n[Outro]`,
  };
}

/**
 * Generates multiple distinct, complete, singable lyric variations from a story excerpt
 * so the user can compare, generate even more options, star favorites, and pick the best one.
 */
export async function generateLyricVariations(
  settings: AppSettings,
  params: {
    storyExcerpt: string;
    genres: string[];
    instruments: string[];
    voice: VoiceConfig;
    storyTone?: string;
    storyFidelity?: 'exact' | 'faithful' | 'creative';
    count?: number;
    existingTitles?: string[];
  }
): Promise<LyricVariation[]> {
  const excerpt = params.storyExcerpt.trim() || 'Uma história inesquecível de superação, fé e amizade';
  const count = Math.max(2, Math.min(4, params.count || 3));
  const genresText = params.genres.join(', ') || 'MPB, Acústico';
  const lang = params.voice.language || 'Português (Brasil)';
  const fidelity = params.storyFidelity || 'faithful';
  const existingList = (params.existingTitles || []).filter(Boolean);

  const isComedy =
    params.genres.some((g) => /zoeira|comédia|cômico|paródia|engraçada|resenha/i.test(g)) ||
    /tirando onda|deboche|zoeira|comédia|risadas/i.test(
      `${params.voice.timbre} ${params.voice.formation} ${params.storyTone || ''}`
    );

  if (settings.geminiApiKey) {
    try {
      const avoidNote =
        existingList.length > 0
          ? `\nIMPORTANTE: O usuário já viu opções com estes títulos: ${existingList.join(
              ', '
            )}. Crie abordagens, títulos, melodias de fraseado e refrões COMPLETAMENTE NOVOS e diferentes dessas!`
          : '';

      const prompt = `Você é um time de 3 compositores premiados criando ${count} VERSÕES COMPLETAMENTE DIFERENTES de letra musical a partir do trecho de história abaixo.

Idioma obrigatório: ${lang}
Estilo musical: ${genresText}
Instrumentos: ${params.instruments.join(', ') || 'Banda completa'}
Voz: ${params.voice.formation} (${params.voice.timbre}), emoção ${params.voice.emotion}/100
Tom narrativo: ${params.storyTone || 'Emocionante / Cinematográfico'}
${isComedy ? 'MODO ZOEIRA/COMÉDIA ATIVADO: faça rimas hilárias, debochadas e super divertidas tirando onda de forma criativa!' : ''}
${avoidNote}

Regras obrigatórias de qualidade musical para TODAS as ${count} opções:
- REGRA DE FIDELIDADE MÁXIMA (CRÍTICO): PRESERVE AO MÁXIMO as palavras originais, frases marcantes, nomes, fatos e o sentido exato do texto enviado pelo usuário! PROIBIDO inventar fatos ou metáforas desconexas que mudem o sentido da letra/história;
${
  fidelity === 'creative'
    ? '- Mantenha a história fiel e dê 3 pegadas criativas diferentes (1. Fiel & Emocionante, 2. Narrativa Cinematográfica, 3. Refrão Chiclete & Vibrante);'
    : '- Opção 1 DEVE ser "🔒 Máxima Fidelidade ao Texto" (mantendo quase literalmente as frases exatas do usuário, apenas organizadas em versos cantáveis com rima leve);\n- Opção 2 DEVE ser "🎵 Fiel com Refrão Marcante" (mantendo todos os fatos e frases do usuário intactos e destacando o refrão com as próprias ideias dele);\n- Opção 3 DEVE ser "✨ Fiel & Poética" (um pouco mais melódica, mas ainda 100% fiel a cada frase, nome e sentido do texto enviado);'
}
- Use versos CURTOS e CLAROS (5 a 9 palavras por linha, 8 a 11 sílabas poéticas, em estrofes de 4 linhas) para a dicção ficar cristalina e nunca cortar palavras;
- NUNCA coloque rótulos de falante ("Voz 1:", "Homem:", "Mulher:", "Narrador:") nem rubricas entre parênteses no meio dos versos — escreva apenas o que o cantor vai cantar;
- NUNCA use as palavras "reza", "rezar", "rezo", "rezando" ou variações — use SEMPRE "oração", "orar", "oro", "orando";
- Use tags simples: [Intro], [Verso 1], [Pré-Refrão], [Refrão], [Verso 2], [Ponte], [Refrão], [Outro].

Trecho da história fornecido pelo usuário:
"""
${excerpt}
"""

Retorne APENAS um JSON válido neste formato exato:
{
  "variations": [
    {
      "angle": "Nome curto da pegada (ex: Poética & Emocionante)",
      "title": "Título marcante da opção",
      "hookPreview": "1 frase com o verso mais forte do refrão",
      "lyrics": "Letra completa estruturada com tags"
    }
  ]
}`;

      const outputText = await generateTextWithCascade(settings.geminiApiKey, prompt);
      const parsed = extractJsonBlock<{
        variations?: Array<{ angle?: string; title?: string; hookPreview?: string; lyrics?: string }>;
      }>(outputText);

      if (parsed && Array.isArray(parsed.variations) && parsed.variations.length > 0) {
        return parsed.variations.slice(0, count).map((v, idx) => ({
          id: `var-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
          angle: v.angle || `Abordagem ${idx + 1}`,
          title: replaceRezaWithOracao(v.title || `Opção ${idx + 1}`),
          hookPreview: replaceRezaWithOracao(v.hookPreview || 'Refrão exclusivo criado a partir da sua história'),
          lyrics: replaceRezaWithOracao(v.lyrics || ''),
        }));
      }
    } catch (err) {
      console.warn('[StudioWave] Lyric variations fallback:', (err as Error).message);
    }
  }

  // Creative offline fallback (guaranteed 3 distinct musical angles even if API quota is exhausted)
  const corePhrase = excerpt.split(/[.!?\n]/)[0].trim().slice(0, 58) || 'Essa história que mora no peito';
  const batchNum = Math.floor(existingList.length / 3) + 1;
  const suffix = batchNum > 1 ? ` (Variação ${batchNum})` : '';

  const fallbackSet: LyricVariation[] = [
    {
      id: `var-${Date.now()}-1`,
      angle: 'Poética & Emocionante',
      title: `Memória Viva${suffix}`,
      hookPreview: 'Cada detalhe dessa história virou melodia no meu coração',
      lyrics: `[Intro]
(Arranjo suave de ${params.instruments[0] || 'violão'} abrindo espaço para a voz)

[Verso 1]
${corePhrase}
O tempo passa mas não apaga a emoção
Cada lembrança ganha brilho no olhar
E vira verso dentro desta canção

[Pré-Refrão]
O peito guarda o que ninguém consegue tirar
E hoje a música veio pra eternizar

[Refrão]
Cada detalhe dessa história virou melodia
Brilha na noite e ilumina o nosso dia
Com voz de verdade e acorde no coração
Nossa memória vive forte na canção

[Verso 2]
Entre risadas, passos firmes e esperança
A gente aprende o valor do que ficou
E a cada nota que ressoa no silêncio
O sentimento inteiro se multiplicou

[Ponte]
Quando a saudade bater forte no peito
Basta dar play pra reviver tudo perfeito

[Refrão]
Cada detalhe dessa história virou melodia
Brilha na noite e ilumina o nosso dia
Com voz de verdade e acorde no coração
Nossa memória vive forte na canção

[Outro]
(Acordes finais suaves acompanhando o último suspiro da voz)`,
    },
    {
      id: `var-${Date.now()}-2`,
      angle: 'Narrativa Cinematográfica',
      title: `Cenas de Uma História${suffix}`,
      hookPreview: 'Do primeiro passo até o grande final, cada cena se tornou imortal',
      lyrics: `[Intro]
(Tema instrumental cinematográfico preparando a narrativa)

[Verso 1]
A cena abre bem no meio da jornada
${corePhrase}
Ninguém sabia onde a estrada ia levar
Mas o destino já estava a desenhar

[Verso 2]
Vieram ventos, reviravoltas e desafios
Cada capítulo testando o coração
Mas na virada a luz rompeu a tempestade
E transformou a luta em celebração

[Refrão]
Do primeiro passo até o grande final
Cada cena dessa história é imortal
Os instrumentos sobem juntos com a voz
Contando tudo o que nasceu dentro de nós

[Solo Instrumental]
(Arranjo crescente de ${params.instruments.slice(0, 2).join(' e ') || 'piano e cordas'})

[Ponte]
Se o filme fosse recomeçar agora
Eu viveria outra vez cada hora

[Refrão]
Do primeiro passo até o grande final
Cada cena dessa história é imortal
Os instrumentos sobem juntos com a voz
Contando tudo o que nasceu dentro de nós

[Outro]
(Resolução grandiosa desacelerando suavemente)`,
    },
    {
      id: `var-${Date.now()}-3`,
      angle: isComedy ? 'Zoeira & Resenha Animada 😂' : 'Refrão Chiclete & Vibrante',
      title: isComedy ? `A Resenha Não Para${suffix}` : `Canta Essa História${suffix}`,
      hookPreview: isComedy
        ? 'Todo mundo rindo alto nessa zoeira sem igual!'
        : 'Levanta a voz e vem cantar junto esse refrão!',
      lyrics: `[Intro]
(Ritmo animado em ${genresText} entrando com energia)

[Verso 1]
Presta atenção que essa história eu vou contar
${corePhrase}
Não tem quem ouça sem abrir um sorrisão
Já virou lenda no meio da multidão

[Pré-Refrão]
Aumenta o som que agora o clima vai subir
Essa batida ninguém vai resistir

[Refrão]
${
  isComedy
    ? 'Solta a risada que a resenha começou\nQuem duvidou agora já se entregou\nTira uma onda, bate palma no refrão\nEssa história virou hit da diversão!'
    : 'Levanta a voz e vem cantar esse refrão\nEssa história contagia o coração\nNo ritmo firme de quem sabe celebrar\nA nossa música chegou pra ficar!'
}

[Verso 2]
De ponta a ponta todo mundo já conhece
Cada detalhe que a gente não esquece
E quando toca no volume lá no alto
O chão inteiro já começa a vibrar

[Ponte]
Chama a galera pra cantar em uma só voz
O melhor capítulo ainda está em nós

[Refrão]
${
  isComedy
    ? 'Solta a risada que a resenha começou\nQuem duvidou agora já se entregou\nTira uma onda, bate palma no refrão\nEssa história virou hit da diversão!'
    : 'Levanta a voz e vem cantar esse refrão\nEssa história contagia o coração\nNo ritmo firme de quem sabe celebrar\nA nossa música chegou pra ficar!'
}

[Outro]
(Final vibrante e marcante em uníssono com a banda)`,
    },
  ];

  return fallbackSet.slice(0, count);
}

/**
 * Polishes an existing song or worship lyric to professional Brazilian Portuguese
 * and locked rhythmic meter while keeping the user's exact message, faith, and story intact.
 */
export async function polishLyricsForHarmonization(
  settings: AppSettings,
  params: {
    title: string;
    lyrics: string;
    genres: string[];
    bpm: number;
    musicalKey: string;
    isStory?: boolean;
    preserveOriginalWords?: boolean;
  }
): Promise<{ title: string; polishedLyrics: string; changesSummary: string[] }> {
  const { deterministicPolishPtBrLyrics } = await import('./harmonizerEngine.js');
  const localCheck = deterministicPolishPtBrLyrics(params.lyrics);

  if (!settings.geminiApiKey || !params.lyrics.trim()) {
    return {
      title: replaceRezaWithOracao(params.title || 'Faixa Harmonizada'),
      polishedLyrics: localCheck.polishedLyrics,
      changesSummary: localCheck.changesSummary,
    };
  }

  try {
    const prompt = `Você é um produtor musical brasileiro sênior e revisor de letras de estúdio (especialista em louvores, MPB, sertanejo e histórias cantadas).
Sua missão é REVISAR e POLIR a letra abaixo para nível PROFISSIONAL de gravação em Português do Brasil (${params.genres.join(', ') || 'Música Brasileira'}, andamento ${params.bpm} BPM, tom ${params.musicalKey}):

REGRAS OBRIGATÓRIAS:
1. ${
      params.preserveOriginalWords !== false
        ? 'MANTENHA AO MÁXIMO as frases originais, nomes, história, fé e sentido exato da letra enviada! Faça apenas correções reais de português, concordância, acentuação e métrica para encaixar na batida sem cortar palavras.'
        : 'Melhore a fluidez, rima e emoção mantendo a mesma história, tema e mensagem central.'
    }
2. Corrija palavras sem padrão do Português Brasileiro, erros de português, expressões truncadas ou fora do compasso.
3. NUNCA use as palavras "reza", "rezar", "rezo", "rezando" — use SEMPRE "oração", "orar", "oro", "orando".
4. Ajuste cada linha cantada para 5 a 9 palavras (métrica regular e respirável) para a voz encaixar perfeitamente na batida de ${params.bpm} BPM sem atropelar nenhum instrumento.
5. NUNCA deixe rótulos de falante ("Voz 1:", "Homem:", "Mulher:", "Narrador:") nem rubricas entre parênteses no meio dos versos.
6. Use tags limpas: [Intro], [Verso 1], [Pré-Refrão], [Refrão], [Verso 2], [Ponte], [Refrão], [Outro].

Título atual: ${params.title}
Letra original:
"""
${params.lyrics}
"""

Retorne APENAS um JSON válido:
{
  "title": "Título corrigido (ou o mesmo se já estiver ótimo)",
  "polishedLyrics": "Letra completa revisada e pronta para cantar no compasso",
  "changesSummary": ["Resumo curto da melhoria 1", "Resumo curto da melhoria 2", "Resumo curto da melhoria 3"]
}`;

    const out = await generateTextWithCascade(settings.geminiApiKey, prompt);
    const parsed = extractJsonBlock<{
      title?: string;
      polishedLyrics?: string;
      changesSummary?: string[];
    }>(out);

    if (parsed?.polishedLyrics) {
      return {
        title: replaceRezaWithOracao(parsed.title || params.title || 'Faixa Harmonizada'),
        polishedLyrics: replaceRezaWithOracao(parsed.polishedLyrics),
        changesSummary:
          Array.isArray(parsed.changesSummary) && parsed.changesSummary.length > 0
            ? parsed.changesSummary.slice(0, 5)
            : localCheck.changesSummary,
      };
    }
  } catch (err) {
    console.warn('[StudioWave] Polish lyrics fallback:', (err as Error).message);
  }

  return {
    title: replaceRezaWithOracao(params.title || 'Faixa Harmonizada'),
    polishedLyrics: localCheck.polishedLyrics,
    changesSummary: localCheck.changesSummary,
  };
}

export async function planStorySaga(
  settings: AppSettings,
  params: {
    storyText: string;
    storyTone: string;
    chapterCount: number;
    genres: string[];
    instruments: string[];
    voice: VoiceConfig;
  }
): Promise<SagaPlanResponse> {
  const count = Math.max(2, Math.min(10, params.chapterCount || 3));
  const genres = params.genres.length ? params.genres : ['MPB', 'Trilha Sonora Épica/Orquestral'];
  const instruments = params.instruments.length
    ? params.instruments
    : ['Violão de Aço', 'Piano de Cauda', 'Violino', 'Violoncelo', 'Bateria Acústica'];

  if (settings.geminiApiKey) {
    try {
      const ai = createClient(settings.geminiApiKey);
      const prompt = `Você é diretor musical e roteirista de "Histórias Cantadas" (álbuns narrativos musicais).
Divida a história abaixo em EXATAMENTE ${count} capítulos musicais sequenciais formando uma SAGA coesa, mantendo o mesmo estilo musical, a mesma voz e continuidade narrativa do começo ao fim.

Tom narrativo: ${params.storyTone}
Idioma das letras: ${params.voice.language}
REGRA DE VOCABULÁRIO OBRIGATÓRIA: NUNCA use as palavras "reza", "rezar", "rezo", "rezando" ou variações — use SEMPRE "oração", "orar", "oro", "orando".
Gêneros preferidos: ${genres.join(', ')}
Instrumentos preferidos: ${instruments.join(', ')}
Voz escolhida: ${params.voice.formation} (${params.voice.timbre})

História original do usuário:
"""
${params.storyText}
"""

Retorne APENAS um JSON válido com esta estrutura exata:
{
  "sagaTitle": "Nome épico/poético da Saga",
  "musicalDna": {
    "genres": ${JSON.stringify(genres)},
    "instruments": ${JSON.stringify(instruments)},
    "voice": ${JSON.stringify(params.voice)},
    "visualTheme": "Descrição visual coesa para manter as capas dos capítulos combinando entre si"
  },
  "chapters": [
    {
      "chapterNumber": 1,
      "title": "Título do Capítulo 1",
      "summary": "Resumo em 1 frase do que acontece neste capítulo",
      "emotionalArc": "Ex: Descoberta e encantamento",
      "lyrics": "Letra completa cantável do capítulo 1 com [Intro], [Verso 1], [Refrão], [Verso 2], [Ponte], [Refrão], [Outro]"
    }
  ]
}`;

      const outputText = await generateTextWithCascade(settings.geminiApiKey, prompt);
      const parsed = extractJsonBlock<SagaPlanResponse>(outputText);
      if (parsed && Array.isArray(parsed.chapters) && parsed.chapters.length > 0) {
        return {
          sagaTitle: parsed.sagaTitle || 'Saga Musical Original',
          musicalDna: {
            genres: parsed.musicalDna?.genres?.length ? parsed.musicalDna.genres : genres,
            instruments: parsed.musicalDna?.instruments?.length ? parsed.musicalDna.instruments : instruments,
            voice: { ...params.voice, ...(parsed.musicalDna?.voice || {}) },
            visualTheme:
              parsed.musicalDna?.visualTheme || 'Ilustração cinematográfica calorosa de livro de histórias',
          },
          chapters: parsed.chapters.slice(0, count).map((ch, idx) => ({
            chapterNumber: idx + 1,
            title: replaceRezaWithOracao(ch.title || `Capítulo ${idx + 1}`),
            summary: replaceRezaWithOracao(ch.summary || 'Continuação da narrativa musical'),
            emotionalArc: ch.emotionalArc || 'Progressão dramática',
            lyrics: replaceRezaWithOracao(
              ch.lyrics || `[Intro]\n\n[Verso 1]\nCapítulo ${idx + 1} da nossa história.`
            ),
          })),
        };
      }
    } catch (err) {
      console.warn('[StudioWave] Gemini saga planner fallback:', (err as Error).message);
    }
  }

  // High-quality offline fallback planner
  const snippet = params.storyText.trim().slice(0, 90) || 'Uma jornada inesquecível';
  const arcTemplates = [
    { label: 'O Começo da Jornada', arc: 'Abertura e descoberta' },
    { label: 'A Travessia e o Desafio', arc: 'Tensão e virada' },
    { label: 'O Clímax da Coragem', arc: 'Emoção máxima' },
    { label: 'O Reencontro e o Legado', arc: 'Resolução luminosa' },
  ];

  const chapters: SagaChapterPlan[] = Array.from({ length: count }, (_, idx) => {
    const tpl =
      idx === 0
        ? arcTemplates[0]
        : idx === count - 1
        ? arcTemplates[3]
        : arcTemplates[1 + ((idx - 1) % 2)];
    return {
      chapterNumber: idx + 1,
      title: `Cap. ${idx + 1} — ${tpl.label}`,
      summary: `${tpl.arc}: desdobramento da história "${snippet}"`,
      emotionalArc: tpl.arc,
      lyrics: `[Intro]
(Tema recorrente da saga tocado em ${instruments[0] || 'violão'} e ${instruments[1] || 'piano'})

[Verso 1]
Neste capítulo ${idx + 1} a história ganha cor e voz
O que começou como sonho agora vive em nós
${snippet}

[Refrão]
Segue a melodia dessa saga sem fim
Cada capítulo acende uma estrela em mim
Do primeiro passo até o grande final
Nossa história cantada se torna imortal

[Verso 2]
Entre luzes e sombras o destino vai girar
Mas o coração sabe exatamente onde chegar

[Ponte]
(${tpl.arc} crescendo com toda a banda)

[Outro]
(Acorde de transição preparando o próximo capítulo)`,
    };
  });

  return {
    sagaTitle: `Saga: ${snippet.split(/[,.!?]/)[0].slice(0, 32)}`,
    musicalDna: {
      genres,
      instruments,
      voice: params.voice,
      visualTheme: 'Arte cinematográfica de estúdio com iluminação quente âmbar e violeta',
    },
    chapters,
  };
}

export interface LyriaAudioResult {
  audioBuffer: Buffer;
  format: AudioFormat;
  interactionId?: string;
  songPlanText?: string;
  estimatedDuration: number;
}

function estimateAudioDuration(buffer: Buffer, format: AudioFormat): number {
  if (format === 'wav' && buffer.length > 44 && buffer.toString('ascii', 0, 4) === 'RIFF') {
    const byteRate = buffer.readUInt32LE(28);
    const dataSize = buffer.readUInt32LE(40);
    if (byteRate > 0) {
      return Math.max(1, Math.round(dataSize / byteRate));
    }
  }
  // Typical 48kHz stereo MP3 bitrate from Lyria is ~192-256 kbps (~24-32 KB/s)
  return Math.max(15, Math.min(320, Math.round(buffer.length / 26000)));
}

export function isFreeTierQuotaError(err: unknown): boolean {
  const msg = String((err as Error)?.message || err || '').toLowerCase();
  return (
    msg.includes('429') ||
    msg.includes('rate limit') ||
    msg.includes('free tier') ||
    msg.includes('limit: 0') ||
    msg.includes('quota') ||
    msg.includes('resource_exhausted')
  );
}

function cleanLyricsForVocalPerformance(lyrics: string): string {
  return lyrics
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => {
      if (!line) return false;
      if (/^\[.*\]$/.test(line)) return false; // omit [Intro], [Verso 1], [Refrão]
      if (/^\(.*\)$/.test(line)) return false; // omit instrumental stage cues
      return true;
    })
    .join('\n')
    .slice(0, 2200);
}

/**
 * Free-Tier compatible Expressive Human Voice performance via Gemini 3.8 TTS
 * (used automatically when Lyria 4 returns 429 Free Tier limit: 0).
 */
export async function generateVoiceWithGeminiTTS(
  settings: AppSettings,
  params: {
    lyrics: string;
    voice: VoiceConfig;
    isStory?: boolean;
    storyTone?: string;
  }
): Promise<Buffer | null> {
  if (!settings.geminiApiKey) return null;
  const performText = cleanLyricsForVocalPerformance(params.lyrics);
  if (!performText) return null;

  const ai = createClient(settings.geminiApiKey);
  const speaker = params.voice.formation.toLowerCase().includes('feminina')
    ? 'Narradora'
    : 'Narrador';
  const styleDesc = [
    params.voice.language === 'Português (Brasil)' ? 'Brazilian Portuguese' : params.voice.language,
    params.voice.formation.toLowerCase().includes('feminina') ? 'warm expressive female voice' : 'warm expressive male voice',
    params.voice.timbre,
    params.isStory
      ? `deeply emotional melodic poetic storytelling (${params.storyTone || 'heartfelt'}), warm lyrical cadence, gentle breathing pauses`
      : 'emotional poetic musical recitation with soulful rhythmic cadence and warm breathing pauses',
    params.voice.emotion >= 75 ? 'passionate and moving delivery' : 'calm intimate delivery',
  ].join(', ');

  for (const model of ['gemini-3.8-flash-tts', 'gemini-3.8-flash-lite-tts']) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const resp: any = await (ai.interactions.create as any)({
        model,
        input: [
          {
            type: 'text',
            text: performText,
            annotations: [
              {
                type: 'speech_metadata',
                speaker,
                style: styleDesc,
              },
            ],
          },
        ],
        response_modalities: ['audio'],
        response_format: { type: 'audio', mime_type: 'audio/wav' },
      });

      if (resp?.output_audio?.data) {
        return Buffer.from(resp.output_audio.data, 'base64');
      }
    } catch (err) {
      console.warn(`[StudioWave] ${model} fallback:`, (err as Error).message);
    }
  }

  return null;
}

export async function generateMusicWithLyria(
  settings: AppSettings,
  technicalPrompt: string,
  requestedFormat?: AudioFormat
): Promise<LyriaAudioResult> {
  if (!settings.geminiApiKey) {
    throw new Error('Chave GEMINI_API_KEY não configurada.');
  }

  const ai = createClient(settings.geminiApiKey);
  const model = settings.lyriaModel || 'lyria-4';
  const format: AudioFormat = requestedFormat || settings.preferredAudioFormat || 'mp3';

  const requestPayload: Record<string, unknown> = {
    model,
    input: technicalPrompt,
  };

  if (format === 'wav' && model === 'lyria-4') {
    requestPayload.response_format = { type: 'audio', mime_type: 'audio/wav' };
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const interaction: any = await (ai.interactions.create as any)(requestPayload);

  const audioObj = interaction?.output_audio;
  if (!audioObj?.data) {
    throw new Error(
      'O motor Lyria não retornou dados de áudio. Verifique se sua chave Gemini possui faturamento (Paid Tier) ativo para modelos Lyria.'
    );
  }

  const audioBuffer = Buffer.from(audioObj.data, 'base64');
  const actualFormat: AudioFormat = String(audioObj.mime_type || '').includes('wav') ? 'wav' : 'mp3';
  const estimatedDuration = estimateAudioDuration(audioBuffer, actualFormat);

  return {
    audioBuffer,
    format: actualFormat,
    interactionId: interaction?.id,
    songPlanText: interaction?.output_text || undefined,
    estimatedDuration,
  };
}

export async function extendOrEditWithLyria(
  settings: AppSettings,
  previousInteractionId: string,
  instruction: string,
  requestedFormat?: AudioFormat
): Promise<LyriaAudioResult> {
  if (!settings.geminiApiKey) {
    throw new Error('Chave GEMINI_API_KEY não configurada.');
  }

  const ai = createClient(settings.geminiApiKey);
  const format: AudioFormat = requestedFormat || settings.preferredAudioFormat || 'mp3';

  const requestPayload: Record<string, unknown> = {
    model: 'lyria-4',
    previous_interaction_id: previousInteractionId,
    input: instruction,
  };

  if (format === 'wav') {
    requestPayload.response_format = { type: 'audio', mime_type: 'audio/wav' };
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const interaction: any = await (ai.interactions.create as any)(requestPayload);
  const audioObj = interaction?.output_audio;
  if (!audioObj?.data) {
    throw new Error('Não foi possível gerar a versão estendida/editada no Lyria 4.');
  }

  const audioBuffer = Buffer.from(audioObj.data, 'base64');
  const actualFormat: AudioFormat = String(audioObj.mime_type || '').includes('wav') ? 'wav' : 'mp3';

  return {
    audioBuffer,
    format: actualFormat,
    interactionId: interaction?.id,
    songPlanText: interaction?.output_text || undefined,
    estimatedDuration: estimateAudioDuration(audioBuffer, actualFormat),
  };
}

export async function generateAlbumCoverWithNanoBanana(
  settings: AppSettings,
  params: {
    title: string;
    description: string;
    genres: string[];
    isStory?: boolean;
    visualTheme?: string;
  }
): Promise<{ buffer: Buffer; ext: 'png' | 'jpg' | 'webp' } | null> {
  if (!settings.geminiApiKey || !settings.autoCoverArt) return null;

  const ai = createClient(settings.geminiApiKey);
  const prompt = `High-end vinyl & streaming album cover art (1:1 square, NO text, NO letters, NO watermarks).
Theme: "${params.title}" — ${params.description}.
Musical style: ${params.genres.join(', ')}.
${params.isStory ? `Storybook cinematic atmosphere: ${params.visualTheme || 'warm luminous golden and twilight violet storytelling painting'}.` : 'Rich atmospheric music studio lighting, warm amber and deep obsidian shadows, artistic photography / digital painting.'}`;

  for (const model of ['gemini-nano-banana-2.1', 'gemini-3.1-flash-lite-image']) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const resp: any = await (ai.interactions.create as any)({
        model,
        input: prompt,
        response_modalities: ['image'],
        response_format: { type: 'image', aspect_ratio: '1:1' },
      });

      if (resp?.output_image?.data) {
        const mime = String(resp.output_image.mime_type || 'image/png');
        const ext = mime.includes('jpeg') || mime.includes('jpg') ? 'jpg' : mime.includes('webp') ? 'webp' : 'png';
        return {
          buffer: Buffer.from(resp.output_image.data, 'base64'),
          ext,
        };
      }
    } catch (err) {
      console.warn(`[StudioWave] Nano Banana (${model}) fallback:`, (err as Error).message.slice(0, 140));
    }
  }
  return null;
}

export async function transcribeAndSyncLyrics(
  settings: AppSettings,
  localAudioPath: string,
  mimeType: string,
  originalLyrics: string,
  totalDuration: number
): Promise<SyncedLyricLine[]> {
  if (!settings.geminiApiKey) {
    return estimateSyncedLyrics(originalLyrics, totalDuration);
  }

  try {
    const ai = createClient(settings.geminiApiKey);
    const uploaded = await ai.files.upload({
      file: localAudioPath,
      config: { mimeType },
    });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const tr: any = await (ai.interactions.create as any)({
      model: 'gemini-transcribe-1',
      input: [{ type: 'audio', uri: uploaded.uri, mime_type: uploaded.mimeType || mimeType }],
      generation_config: {
        transcription_config: {
          mode: { type: 'verbatim', timestamp_granularities: ['word'] },
        },
      },
    });

    // Extract word timestamps from steps if present
    interface RawWord {
      text: string;
      start: number;
      end: number;
    }
    const words: RawWord[] = [];

    for (const step of tr?.steps || []) {
      for (const item of step?.content || []) {
        const fullText: string = item?.text || '';
        const textBuf = Buffer.from(fullText, 'utf-8');
        const wordInfos = item?.word_info || item?.annotations || [];
        for (const w of wordInfos) {
          const startSec = Number(w?.start_time ?? w?.startTime ?? w?.start ?? NaN);
          const endSec = Number(w?.end_time ?? w?.endTime ?? w?.end ?? NaN);
          if (!Number.isNaN(startSec)) {
            let wordStr = w?.word || w?.text || '';
            if (!wordStr && typeof w?.start_index === 'number' && typeof w?.end_index === 'number') {
              wordStr = textBuf.subarray(w.start_index, w.end_index).toString('utf-8').trim();
            }
            if (wordStr) {
              words.push({
                text: wordStr,
                start: startSec,
                end: Number.isNaN(endSec) ? startSec + 0.4 : endSec,
              });
            }
          }
        }
      }
    }

    if (words.length >= 4) {
      // Group words into readable karaoke lines (~7 words or pause > 1.4s)
      const lines: SyncedLyricLine[] = [];
      let bucket: RawWord[] = [];

      const flush = () => {
        if (bucket.length === 0) return;
        lines.push({
          time: Number(bucket[0].start.toFixed(2)),
          endTime: Number(bucket[bucket.length - 1].end.toFixed(2)),
          text: bucket.map((b) => b.text).join(' '),
        });
        bucket = [];
      };

      for (const w of words) {
        if (bucket.length > 0) {
          const prev = bucket[bucket.length - 1];
          if (w.start - prev.end > 1.35 || bucket.length >= 8) {
            flush();
          }
        }
        bucket.push(w);
      }
      flush();
      if (lines.length > 0) return lines;
    }
  } catch (err) {
    console.warn('[StudioWave] Gemini transcribe sync fallback:', (err as Error).message);
  }

  return estimateSyncedLyrics(originalLyrics, totalDuration);
}

export async function testGeminiConnection(apiKey: string): Promise<{ ok: boolean; message: string }> {
  if (!apiKey || apiKey.trim().length < 10) {
    return { ok: false, message: 'Informe uma chave GEMINI_API_KEY válida.' };
  }
  try {
    const ai = createClient(apiKey.trim());
    const resp = await ai.interactions.create({
      model: 'gemini-helium',
      input: 'Responda apenas com a palavra: OK',
    });
    if (resp?.output_text) {
      return {
        ok: true,
        message: 'Conexão validada com sucesso! Gemini Helium + Lyria 4 prontos para gerar músicas reais.',
      };
    }
    return { ok: false, message: 'Resposta inesperada da API Gemini.' };
  } catch (err) {
    return { ok: false, message: `Falha na autenticação: ${(err as Error).message}` };
  }
}
