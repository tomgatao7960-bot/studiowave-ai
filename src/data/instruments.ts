export interface InstrumentCategory {
  id: string;
  label: string;
  icon: string;
  instruments: string[];
}

export const INSTRUMENT_CATEGORIES: InstrumentCategory[] = [
  {
    id: 'cordas',
    label: 'Cordas',
    icon: '🎸',
    instruments: [
      'Violão de Aço',
      'Violão de Nylon',
      'Guitarra Limpa',
      'Guitarra Distorcida',
      'Baixo Elétrico',
      'Contrabaixo Acústico',
      'Violino',
      'Violoncelo',
      'Cavaquinho',
      'Viola Caipira',
    ],
  },
  {
    id: 'teclas',
    label: 'Teclas',
    icon: '🎹',
    instruments: [
      'Piano de Cauda',
      'Piano Elétrico (Rhodes)',
      'Órgão Hammond',
      'Sintetizador Analógico',
      'Acordeon/Sanfona',
    ],
  },
  {
    id: 'percussao',
    label: 'Percussão',
    icon: '🥁',
    instruments: [
      'Bateria Acústica',
      'Bateria Eletrônica (808)',
      'Cajón',
      'Pandeiro',
      'Surdo',
      'Congas',
    ],
  },
  {
    id: 'sopros',
    label: 'Sopros',
    icon: '🎷',
    instruments: ['Saxofone', 'Trompete', 'Flauta Transversal', 'Gaita'],
  },
];

export const ALL_INSTRUMENTS = INSTRUMENT_CATEGORIES.flatMap((cat) => cat.instruments);
