export const LYRIC_METATAGS = [
  '[Intro]',
  '[Verso]',
  '[Pré-Refrão]',
  '[Refrão]',
  '[Solo]',
  '[Ponte]',
  '[Outro]',
];

export const NEGATIVE_PROMPT_CHIPS = [
  'sem autotune excessivo',
  'sem voz metálica',
  'sem bateria eletrônica',
  'sem distorção pesada',
  'sem som robotizado',
  'sem batida acelerada',
];

export const AUTO_MOOD_CHIPS = [
  { label: 'Livre (IA escolhe tudo)', value: '' },
  { label: 'Romântico Brasileiro ❤️', value: 'balada romântica brasileira apaixonada com violão, piano suave, saxofone e voz humana emocionada falando de amor verdadeiro' },
  { label: 'Romântico Internacional (Slow Ballad) 🌹', value: 'balada romântica internacional estilo soft rock / power ballad com piano de cauda, cordas e refrão emocionante de amor' },
  { label: 'Gospel / Louvor & Adoração', value: 'gospel brasileiro emocionante, louvor e adoração com fé, esperança e coral vivo' },
  { label: 'Zoeira / Comédia Tirando Onda 😂', value: 'comédia musical super divertida, alto-astral e bem-humorada tirando onda com amigos, vocal expressivo e risadas' },
  { label: 'Emocionante & Poética', value: 'emocionante, nostálgica e cheia de alma' },
  { label: 'Alegre & Contagiante', value: 'alegre, solar, dançante e alto-astral' },
  { label: 'Épica & Cinematográfica', value: 'épica, grandiosa e arrepiante' },
  { label: 'Relaxante & Intimista', value: 'calma, acústica e acolhedora para fim de tarde' },
];

export const STORY_TONES = [
  { id: 'Emocionante / Cinematográfico', label: 'Emocionante / Cinema', desc: 'Arco dramático tocante e grandioso' },
  { id: 'Romance & Paixão', label: 'Romance & Paixão ❤️', desc: 'História de amor intensa, doce e arrepiante' },
  { id: 'Gospel / Testemunho & Fé', label: 'Gospel / Fé & Bíblia', desc: 'Histórias bíblicas, milagres e testemunhos' },
  { id: 'Zoeira / Tirando Onda (Comédia)', label: 'Zoeira / Tirando Onda 😂', desc: 'Divertida, debochada e engraçada com a galera' },
  { id: 'Conto Infantil / Mágico', label: 'Conto Infantil / Mágico', desc: 'Lúdico, encantador e cheio de fantasia' },
  { id: 'Cordel / Sertão Nordestino', label: 'Cordel / Sertão', desc: 'Rimas ricas, ritmo nordestino e tradição' },
  { id: 'Biográfico / Homenagem', label: 'Homenagem / Memória', desc: 'Afetivo, verdadeiro e inesquecível' },
];

export interface StoryTemplate {
  id: string;
  label: string;
  tone: string;
  genres: string[];
  instruments: string[];
  story: string;
}

export const STORY_TEMPLATES: StoryTemplate[] = [
  {
    id: 'zoeira-churrasco',
    label: 'Zoeira: O Amigo que Nunca Leva Carne 😂',
    tone: 'Zoeira / Tirando Onda (Comédia)',
    genres: ['Zoeira / Tirando Onda', 'Rock Cômico (Estilo Mamonas)'],
    instruments: ['Guitarra Distorcida', 'Acordeon/Sanfona', 'Baixo Elétrico', 'Bateria Acústica', 'Trompete'],
    story:
      'Todo sábado a turma marca churrasco e o Carlinhos é o primeiro a confirmar no grupo do WhatsApp, mas chega sempre com um pacote de pão de alho murcho ou um refrigerante quente. Na hora de assar a picanha ele some, na hora de comer aparece com o prato maior da casa e ainda pergunta se sobrou marmita para levar pra janta. Mesmo assim ninguém larga dele porque sem a resenha do Carlinhos a festa não tem graça nenhuma!',
  },
  {
    id: 'gospel-davi',
    label: 'História Bíblica: Davi e o Gigante',
    tone: 'Gospel / Testemunho & Fé',
    genres: ['Gospel Brasileiro', 'Louvor & Adoração (Worship)'],
    instruments: ['Piano de Cauda', 'Órgão Hammond', 'Violino', 'Guitarra Limpa', 'Bateria Acústica'],
    story:
      'No vale de Elá, todo um exército tremia diante do gigante Golias. Um jovem pastor chamado Davi, acostumado a louvar nos campos enquanto cuidava das ovelhas, recusou a armadura pesada do rei e escolheu apenas cinco pedras lisas do riacho e a fé inabalável em Deus. Com coragem e adoração no coração, ele enfrentou o impossível e venceu, mostrando que a verdadeira força vem do alto.',
  },
  {
    id: 'avô-viola',
    label: 'Homenagem ao Avô e sua Viola',
    tone: 'Biográfico / Homenagem',
    genres: ['Sertanejo Raiz', 'MPB'],
    instruments: ['Viola Caipira', 'Violão de Aço', 'Acordeon/Sanfona', 'Contrabaixo Acústico'],
    story:
      'Seu Antônio morava numa casa simples no interior de Minas com uma viola caipira herdada do pai. Todo domingo reunia os netos na varanda com cheiro de café passado e contava histórias da roça. Um dia ele ensinou ao neto mais novo o primeiro acorde, dizendo que enquanto a música viver, ninguém parte de verdade. Anos depois, o neto sobe num palco grande pela primeira vez e toca exatamente aquela melodia em homenagem ao avô.',
  },
  {
    id: 'estrela-menina',
    label: 'Conto Infantil: A Menina e o Vagalume',
    tone: 'Conto Infantil / Mágico',
    genres: ['Folk', 'Trilha Sonora Épica/Orquestral'],
    instruments: ['Piano de Cauda', 'Flauta Transversal', 'Violino', 'Violão de Nylon'],
    story:
      'Clara tinha medo do escuro até encontrar um pequeno vagalume chamado Lumi que havia perdido o brilho por estar longe da floresta. Juntos, eles atravessam o jardim encantado, conversam com a coruja sábia e sobem a colina das nuvens. Quando Clara canta uma canção de coragem para ajudar o amigo, Lumi volta a brilhar como uma estrela e Clara descobre que a luz mais bonita já morava dentro dela.',
  },
  {
    id: 'cartas-trem',
    label: 'Romance: As Cartas da Estação',
    tone: 'Romance & Reencontro',
    genres: ['MPB', 'Acústico/Unplugged'],
    instruments: ['Piano de Cauda', 'Violoncelo', 'Violão de Aço', 'Bateria Acústica'],
    story:
      'Helena e Lucas se conheceram esperando o trem das sete sob uma chuva forte em São Paulo. A vida levou Lucas para estudar fora do país, mas eles prometeram escrever uma carta por mês durante cinco anos. No último inverno, uma carta se perdeu e o silêncio quase separou os dois, até que Helena volta à mesma estação no aniversário de cinco anos e encontra Lucas esperando na plataforma com um guarda-chuva amarelo.',
  },
  {
    id: 'cavaleiro-mar',
    label: 'Aventura: O Barco de Papel que Virou Navio',
    tone: 'Aventura Épica / Fantasia',
    genres: ['Rock', 'Trilha Sonora Épica/Orquestral'],
    instruments: ['Violino', 'Violoncelo', 'Guitarra Limpa', 'Piano de Cauda', 'Bateria Acústica'],
    story:
      'Um jovem pescador sonhava em atravessar o Mar das Brumas para encontrar a ilha onde o sol descansava. Todos na vila riam dele dizendo que era impossível. Ele construiu seu barco com tábuas velhas e partiu enfrentando tempestades gigantes e o canto das sereias. Quando já quase desistia, uma baleia luminosa guiou seu leme até o horizonte dourado, provando que quem acredita abre caminhos no mar.',
  },
];
