import { VoiceConfig } from '../types/music';

export const VOICE_FORMATIONS = [
  { id: 'Voz Masculina', label: 'Voz Masculina', hint: 'Solista masculino natural' },
  { id: 'Voz Feminina', label: 'Voz Feminina', hint: 'Solista feminina natural' },
  { id: 'Dueto (Homem + Mulher)', label: 'Dueto (H + M)', hint: 'Vozes alternando e harmonizando' },
  { id: 'Coral/Gospel', label: 'Coral / Gospel', hint: 'Solista + coral harmônico rico' },
  { id: 'Banda com Backing Vocals', label: 'Banda + Backing', hint: 'Vocal principal com coros de apoio' },
  { id: 'Galera / Resenha com Risadas', label: 'Galera / Resenha 😂', hint: 'Vocal animado com amigos rindo e zoando no coro' },
];

export const VOICE_TIMBRES = [
  { id: 'Suave/Aveludada', label: 'Suave / Aveludada' },
  { id: 'Rouca/Emocionada', label: 'Rouca / Emocionada' },
  { id: 'Potente/Rasgada', label: 'Potente / Rasgada' },
  { id: 'Grave Profundo', label: 'Grave Profundo' },
  { id: 'Aguda Cristalina', label: 'Aguda Cristalina' },
  { id: 'Sussurrada/Intimista', label: 'Sussurrada / Intimista' },
  { id: 'Divertida/Tirando Onda', label: 'Divertida / Tirando Onda 😂' },
  { id: 'Sarcástica/Deboche', label: 'Sarcástica / Deboche 😜' },
];

export const VOICE_LANGUAGES = [
  { id: 'Português (Brasil)', label: 'Português (Brasil)', flag: '🇧🇷' },
  { id: 'Inglês', label: 'Inglês', flag: '🇺🇸' },
  { id: 'Espanhol', label: 'Espanhol', flag: '🇪🇸' },
  { id: 'Italiano', label: 'Italiano', flag: '🇮🇹' },
  { id: 'Francês', label: 'Francês', flag: '🇫🇷' },
  { id: 'Japonês', label: 'Japonês', flag: '🇯🇵' },
];

export const DEFAULT_VOICE_CONFIG: VoiceConfig = {
  formation: 'Voz Masculina',
  timbre: 'Rouca/Emocionada',
  emotion: 74,
  naturalness: 96,
  language: 'Português (Brasil)',
};
