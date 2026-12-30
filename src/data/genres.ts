export interface GenreCategory {
  id: string;
  label: string;
  badgeColor: string;
  genres: string[];
}

export const GENRE_CATEGORIES: GenreCategory[] = [
  {
    id: 'brasileiros',
    label: 'Brasileiros',
    badgeColor: 'text-amber-300 border-amber-500/30 bg-amber-500/10',
    genres: [
      'Sertanejo Raiz',
      'Sertanejo Universitário',
      'MPB',
      'Samba',
      'Pagode',
      'Bossa Nova',
      'Forró',
      'Funk',
      'Piseiro',
    ],
  },
  {
    id: 'romanticos-brasileiros',
    label: 'Românticos Brasileiros',
    badgeColor: 'text-pink-300 border-pink-400/35 bg-pink-500/10',
    genres: [
      'Sertanejo Romântico / Modão Apaixonado',
      'MPB Romântica',
      'Brega Romântico Clássico',
      'Pagode Romântico (Anos 90)',
      'Seresta / Bolero Brasileiro',
      'Forró Romântico / Das Antigas',
      'Arrocha Romântico / Sofrência',
      'Pop Romântico Brasileiro (Balada)',
      'Bossa Nova Romântica',
    ],
  },
  {
    id: 'romanticos-internacionais',
    label: 'Românticos Internacionais',
    badgeColor: 'text-fuchsia-300 border-fuchsia-400/35 bg-fuchsia-500/10',
    genres: [
      'Balada Pop Romântica (Power Ballad)',
      'Soft Rock Romântico (Anos 80/90)',
      'R&B Slow Jam Romântico',
      'Soul Romântico / Motown Love',
      'Bolero & Balada Latina Romântica',
      'Balada Italiana Romântica',
      'Chanson Francesa Romântica',
      'Country Love Ballad',
      'Acoustic Love Song / Folk Romântico',
    ],
  },
  {
    id: 'gospel',
    label: 'Gospel & Louvor',
    badgeColor: 'text-yellow-200 border-yellow-400/35 bg-yellow-500/10',
    genres: [
      'Gospel Brasileiro',
      'Louvor & Adoração (Worship)',
      'Gospel Pentecostal',
      'Gospel Acústico',
      'Gospel Sertanejo',
      'Gospel Pop / Contemporâneo',
      'Gospel Rock',
      'Coral Gospel / Black Music',
      'Hinos Clássicos / Harpa',
    ],
  },
  {
    id: 'humor-zoeira',
    label: 'Humor & Zoeira',
    badgeColor: 'text-lime-300 border-lime-400/35 bg-lime-500/10',
    genres: [
      'Zoeira / Tirando Onda',
      'Comédia Musical / Paródia',
      'Rock Cômico (Estilo Mamonas)',
      'Brega / Arrocha Zoeira',
      'Sertanejo de Resenha / Cômico',
      'Pagode / Samba de Zoeira',
      'Repente / Embolada Engraçada',
      'Funk / Piseiro de Zoeira',
    ],
  },
  {
    id: 'internacionais',
    label: 'Internacionais',
    badgeColor: 'text-rose-300 border-rose-500/30 bg-rose-500/10',
    genres: [
      'Pop',
      'Rock',
      'Heavy Metal',
      'Blues',
      'Jazz',
      'Soul',
      'R&B',
      'Hip-Hop/Rap',
      'Reggae',
      'Country',
      'Folk',
      'Indie',
    ],
  },
  {
    id: 'eletronica-cinema',
    label: 'Eletrônica & Cinema',
    badgeColor: 'text-violet-300 border-violet-500/30 bg-violet-500/10',
    genres: [
      'House',
      'Techno',
      'Synthwave',
      'Lo-Fi',
      'Trilha Sonora Épica/Orquestral',
      'Acústico/Unplugged',
    ],
  },
];

export const ALL_GENRES: string[] = GENRE_CATEGORIES.flatMap((cat) => cat.genres);

export interface StyleFusionRecipe {
  id: string;
  name: string;
  subtitle: string;
  genres: string[];
  instruments: string[];
  voiceFormation: string;
  voiceTimbre: string;
  emotion: number;
  promptExample: string;
  accent: string;
}

export const EXPLORE_RECIPES: StyleFusionRecipe[] = [
  {
    id: 'sertanejo-saudade',
    name: 'Sertanejo Universitário Emocionado',
    subtitle: 'Violão de aço, sanfona calorosa e refrão arrepiante',
    genres: ['Sertanejo Universitário', 'Acústico/Unplugged'],
    instruments: ['Violão de Aço', 'Acordeon/Sanfona', 'Baixo Elétrico', 'Bateria Acústica'],
    voiceFormation: 'Voz Masculina',
    voiceTimbre: 'Rouca/Emocionada',
    emotion: 84,
    promptExample:
      'Uma balada romântica de sertanejo universitário com violão de aço, sanfona suave e voz masculina emocionada falando sobre saudade e estrada de volta pra casa.',
    accent: 'from-amber-500/25 via-orange-500/10 to-transparent',
  },
  {
    id: 'mpb-lofi',
    name: 'MPB + Lo-Fi de Fim de Tarde',
    subtitle: 'Violão de nylon intimista com Rhodes suave e batida aconchegante',
    genres: ['MPB', 'Lo-Fi', 'Bossa Nova'],
    instruments: ['Violão de Nylon', 'Piano Elétrico (Rhodes)', 'Contrabaixo Acústico', 'Cajón'],
    voiceFormation: 'Voz Feminina',
    voiceTimbre: 'Suave/Aveludada',
    emotion: 55,
    promptExample:
      'MPB moderna com textura Lo-Fi, violão de nylon dedilhado e piano Rhodes morno, cantada por voz feminina aveludada sobre café quente em dia de chuva.',
    accent: 'from-rose-500/20 via-amber-500/10 to-transparent',
  },
  {
    id: 'rock-orquestral',
    name: 'Rock + Orquestral Cinematográfico',
    subtitle: 'Guitarras poderosas unidas a violinos, violoncelo e piano de cauda',
    genres: ['Rock', 'Trilha Sonora Épica/Orquestral'],
    instruments: ['Guitarra Distorcida', 'Piano de Cauda', 'Violino', 'Violoncelo', 'Bateria Acústica'],
    voiceFormation: 'Banda com Backing Vocals',
    voiceTimbre: 'Potente/Rasgada',
    emotion: 92,
    promptExample:
      'Um hino de rock sinfônico grandioso que começa íntimo no piano de cauda e explode em guitarras e cordas orquestrais sobre superação.',
    accent: 'from-violet-500/25 via-rose-500/10 to-transparent',
  },
  {
    id: 'forro-dueto',
    name: 'Forró Pé de Serra em Dueto',
    subtitle: 'Sanfona dançante, zabumba/pandeiro e dueto apaixonado',
    genres: ['Forró', 'MPB'],
    instruments: ['Acordeon/Sanfona', 'Violão de Aço', 'Pandeiro', 'Flauta Transversal'],
    voiceFormation: 'Dueto (Homem + Mulher)',
    voiceTimbre: 'Suave/Aveludada',
    emotion: 76,
    promptExample:
      'Forró romântico nordestino em dueto homem e mulher trocando versos de carinho sob o céu estrelado do São João.',
    accent: 'from-amber-400/25 via-yellow-500/10 to-transparent',
  },
  {
    id: 'gospel-coral',
    name: 'Gospel Brasileiro com Coral Vivo',
    subtitle: 'Órgão Hammond, piano de cauda e coral emocionante',
    genres: ['Gospel Brasileiro', 'Coral Gospel / Black Music'],
    instruments: ['Piano de Cauda', 'Órgão Hammond', 'Baixo Elétrico', 'Bateria Acústica', 'Guitarra Limpa'],
    voiceFormation: 'Coral/Gospel',
    voiceTimbre: 'Potente/Rasgada',
    emotion: 90,
    promptExample:
      'Adoração contemporânea brasileira com piano de cauda, órgão Hammond quente e coral gospel emocionante falando de gratidão, fé e esperança.',
    accent: 'from-amber-500/25 via-violet-500/15 to-transparent',
  },
  {
    id: 'worship-adoracao',
    name: 'Louvor & Adoração (Worship Intimista)',
    subtitle: 'Piano suave crescente, violão, pads atmosféricos e voz emocionante',
    genres: ['Louvor & Adoração (Worship)', 'Gospel Acústico'],
    instruments: ['Piano de Cauda', 'Violão de Aço', 'Guitarra Limpa', 'Violoncelo', 'Bateria Acústica'],
    voiceFormation: 'Dueto (Homem + Mulher)',
    voiceTimbre: 'Rouca/Emocionada',
    emotion: 86,
    promptExample:
      'Louvor de adoração contemporânea (Worship) começando suave no piano de cauda e crescendo em um refrão congregacional emocionante sobre graça e paz.',
    accent: 'from-yellow-500/20 via-amber-500/15 to-transparent',
  },
  {
    id: 'synthwave-pop',
    name: 'Synthwave Retrô + Saxofone Noturno',
    subtitle: 'Sintetizadores analógicos dos anos 80 e solo de sax inesquecível',
    genres: ['Synthwave', 'Pop'],
    instruments: ['Sintetizador Analógico', 'Baixo Elétrico', 'Saxofone', 'Bateria Eletrônica (808)'],
    voiceFormation: 'Voz Feminina',
    voiceTimbre: 'Aguda Cristalina',
    emotion: 78,
    promptExample:
      'Synthwave noturno nostálgico em português sobre dirigir pelas luzes neon da cidade encontrando liberdade e coragem.',
    accent: 'from-fuchsia-500/25 via-violet-500/15 to-transparent',
  },
  {
    id: 'samba-pagode',
    name: 'Samba & Pagode de Quintal',
    subtitle: 'Cavaquinho pulsante, surdo, pandeiro e alegria genuína',
    genres: ['Samba', 'Pagode'],
    instruments: ['Cavaquinho', 'Violão de Nylon', 'Pandeiro', 'Surdo', 'Congas'],
    voiceFormation: 'Banda com Backing Vocals',
    voiceTimbre: 'Rouca/Emocionada',
    emotion: 80,
    promptExample:
      'Samba de raiz com cavaquinho solto, pandeiro e coro de amigos celebrando a amizade, a família e o domingo de sol.',
    accent: 'from-emerald-500/20 via-amber-500/15 to-transparent',
  },
  {
    id: 'jazz-blues',
    name: 'Jazz & Blues Intimista de Clube',
    subtitle: 'Contrabaixo acústico, saxofone suave e voz grave envolvente',
    genres: ['Jazz', 'Blues', 'Soul'],
    instruments: ['Piano de Cauda', 'Contrabaixo Acústico', 'Saxofone', 'Guitarra Limpa', 'Bateria Acústica'],
    voiceFormation: 'Voz Masculina',
    voiceTimbre: 'Grave Profundo',
    emotion: 68,
    promptExample:
      'Blues jazzístico à meia-luz com contrabaixo acústico, solo de saxofone aveludado e voz grave profunda contando uma memória inesquecível.',
    accent: 'from-sky-500/20 via-amber-500/15 to-transparent',
  },
  {
    id: 'rock-comico-mamonas',
    name: 'Rock Cômico / Zoeira de Amigos',
    subtitle: 'Guitarras agitadas, coro da galera rindo e letra tirando onda',
    genres: ['Rock Cômico (Estilo Mamonas)', 'Zoeira / Tirando Onda'],
    instruments: ['Guitarra Distorcida', 'Baixo Elétrico', 'Bateria Acústica', 'Acordeon/Sanfona', 'Trompete'],
    voiceFormation: 'Galera / Resenha com Risadas',
    voiceTimbre: 'Divertida/Tirando Onda',
    emotion: 92,
    promptExample:
      'Rock cômico acelerado estilo Mamonas Assassinas tirando onda de forma bem-humorada com aquele amigo que sempre chega atrasado e nunca paga a conta.',
    accent: 'from-lime-500/25 via-amber-500/15 to-transparent',
  },
  {
    id: 'sertanejo-resenha',
    name: 'Sertanejo / Brega de Resenha',
    subtitle: 'Sanfona animada, violão batidão e vocal cheio de deboche bem-humorado',
    genres: ['Sertanejo de Resenha / Cômico', 'Brega / Arrocha Zoeira'],
    instruments: ['Violão de Aço', 'Acordeon/Sanfona', 'Baixo Elétrico', 'Bateria Acústica', 'Trompete'],
    voiceFormation: 'Galera / Resenha com Risadas',
    voiceTimbre: 'Sarcástica/Deboche',
    emotion: 86,
    promptExample:
      'Sertanejo cômico de resenha com sanfona animada e vocal tirando onda do amigo que promete dieta toda segunda-feira mas ataca o churrasco no domingo.',
    accent: 'from-yellow-500/25 via-lime-500/10 to-transparent',
  },
  {
    id: 'romantico-brasileiro-seresta',
    name: 'Romântico Brasileiro: Modão & Seresta',
    subtitle: 'Violão de nylon, saxofone apaixonado, piano suave e voz arrepiante',
    genres: ['Sertanejo Romântico / Modão Apaixonado', 'Seresta / Bolero Brasileiro'],
    instruments: ['Violão de Nylon', 'Saxofone', 'Piano de Cauda', 'Baixo Elétrico', 'Bateria Acústica'],
    voiceFormation: 'Voz Masculina',
    voiceTimbre: 'Rouca/Emocionada',
    emotion: 90,
    promptExample:
      'Balada romântica brasileira estilo modão apaixonado e seresta com solo de saxofone, violão de nylon e voz emocionada declarando amor eterno.',
    accent: 'from-pink-500/25 via-rose-500/15 to-transparent',
  },
  {
    id: 'pagode-90-romantico',
    name: 'Pagode Romântico Anos 90',
    subtitle: 'Cavaquinho cadenciado, teclado Rhodes, pandeiro suave e refrão apaixonado',
    genres: ['Pagode Romântico (Anos 90)', 'MPB Romântica'],
    instruments: ['Cavaquinho', 'Violão de Nylon', 'Piano Elétrico (Rhodes)', 'Pandeiro', 'Baixo Elétrico'],
    voiceFormation: 'Banda com Backing Vocals',
    voiceTimbre: 'Suave/Aveludada',
    emotion: 82,
    promptExample:
      'Pagode romântico clássico dos anos 90 com cavaquinho doce, teclado suave, backing vocals harmonizados e letra apaixonada sobre um amor que mudou tudo.',
    accent: 'from-rose-500/25 via-amber-500/10 to-transparent',
  },
  {
    id: 'power-ballad-internacional',
    name: 'Power Ballad / Soft Rock Internacional',
    subtitle: 'Piano de cauda intimista que cresce em guitarra limpa, saxofone e cordas',
    genres: ['Soft Rock Romântico (Anos 80/90)', 'Balada Pop Romântica (Power Ballad)'],
    instruments: ['Piano de Cauda', 'Guitarra Limpa', 'Saxofone', 'Violino', 'Bateria Acústica'],
    voiceFormation: 'Dueto (Homem + Mulher)',
    voiceTimbre: 'Potente/Rasgada',
    emotion: 92,
    promptExample:
      'Classic 80s/90s international romantic soft rock power ballad starting softly on grand piano and soaring into an emotional duet chorus with lush strings and guitar solo.',
    accent: 'from-fuchsia-500/25 via-pink-500/15 to-transparent',
  },
];
