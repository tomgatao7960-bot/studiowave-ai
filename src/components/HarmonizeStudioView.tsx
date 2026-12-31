import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  AudioWaveform,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Info,
  Loader2,
  Music2,
  Pause,
  Play,
  Search,
  Sliders,
  Sparkles,
  Upload,
  Wand2,
  Zap,
} from 'lucide-react';
import { DEFAULT_VOICE_CONFIG } from '../data/voices';
import { musicEngineService } from '../services/musicEngineService';
import {
  HarmonizeDiagnosis,
  HarmonizeProfile,
  Track,
  VoiceConfig,
} from '../types/music';
import { InstrumentBank } from './InstrumentBank';
import { VoiceBank } from './VoiceBank';

interface HarmonizeStudioViewProps {
  tracks: Track[];
  initialTrackId?: string | null;
  currentTrack: Track | null;
  isPlaying: boolean;
  onPlayTrack: (track: Track) => void;
  onTrackUploaded: (track: Track) => void;
  onStartHarmonize: (params: {
    trackId: string;
    mode: 'reproduce' | 'master-only';
    profile: HarmonizeProfile;
    bpm: number;
    musicalKey: string;
    applyFfmpegMaster: boolean;
    fixInstruments: boolean;
    fixPtBr: boolean;
    preserveOriginalWords: boolean;
    title?: string;
    lyrics?: string;
    genres?: string[];
    instruments?: string[];
    voice?: Partial<VoiceConfig>;
    durationHint?: number;
  }) => Promise<void>;
  isBusy: boolean;
  maxDurationSec: number;
}

const PROFILES: Array<{
  id: HarmonizeProfile;
  label: string;
  badge: string;
  desc: string;
  defaultBpm: number;
  defaultKey: string;
}> = [
  {
    id: 'worship-pro',
    label: '🙏 Louvor & Adoração Pro',
    badge: 'Worship / Gospel',
    desc: 'Voz cristalina, piano e pads alinhados, bateria firme no compasso e refrão grandioso',
    defaultBpm: 72,
    defaultKey: 'Sol Maior (G)',
  },
  {
    id: 'story-aligned',
    label: '📖 História Cantada Alinhada',
    badge: 'Narrativa',
    desc: 'Dicção PT-BR nítida, versos respiráveis e instrumentos subindo juntos com a voz',
    defaultBpm: 84,
    defaultKey: 'Dó Maior (C)',
  },
  {
    id: 'ballad-studio',
    label: '❤️ Balada Romântica Estúdio',
    badge: 'Romântico',
    desc: 'Harmonia quente, saxofone/cordas aveludados e batida lenta cravada',
    defaultBpm: 78,
    defaultKey: 'Ré Maior (D)',
  },
  {
    id: 'band-locked',
    label: '🎸 Banda Travada no Compasso',
    badge: 'Sertanejo / Pop / Rock',
    desc: 'Baixo e bateria colados no tempo exato, sem batidas fora ou emboladas',
    defaultBpm: 102,
    defaultKey: 'Lá Maior (A)',
  },
  {
    id: 'acoustic-pure',
    label: '🪕 Acústico Orgânico',
    badge: 'MPB / Unplugged',
    desc: 'Som limpo, violão/piano precisos e naturalidade vocal sem peso artificial',
    defaultBpm: 86,
    defaultKey: 'Mi Menor (Em)',
  },
];

const MUSICAL_KEYS = [
  'Dó Maior (C)',
  'Sol Maior (G)',
  'Ré Maior (D)',
  'Lá Maior (A)',
  'Mi Maior (E)',
  'Fá Maior (F)',
  'Si Bemol Maior (Bb)',
  'Lá Menor (Am)',
  'Mi Menor (Em)',
  'Ré Menor (Dm)',
];

function fmtDur(sec: number): string {
  const s = Math.max(0, Math.round(sec || 0));
  return `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, '0')}`;
}

export const HarmonizeStudioView: React.FC<HarmonizeStudioViewProps> = ({
  tracks,
  initialTrackId,
  currentTrack,
  isPlaying,
  onPlayTrack,
  onTrackUploaded,
  onStartHarmonize,
  isBusy,
  maxDurationSec,
}) => {
  const [selectedId, setSelectedId] = useState<string>(initialTrackId || tracks[0]?.id || '');
  const [pickerFilter, setPickerFilter] = useState<'all' | 'stories' | 'worship' | 'romantic'>('all');
  const [search, setSearch] = useState('');

  const [diagnosing, setDiagnosing] = useState(false);
  const [diagnosis, setDiagnosis] = useState<HarmonizeDiagnosis | null>(null);

  const [repairMode, setRepairMode] = useState<'reproduce' | 'master-only'>('reproduce');
  const [profile, setProfile] = useState<HarmonizeProfile>('worship-pro');
  const [bpm, setBpm] = useState(72);
  const [musicalKey, setMusicalKey] = useState('Sol Maior (G)');
  const [fixPtBr, setFixPtBr] = useState(true);
  const [preserveOriginalWords, setPreserveOriginalWords] = useState(true);
  const [fixInstruments, setFixInstruments] = useState(true);
  const [applyFfmpegMaster, setApplyFfmpegMaster] = useState(true);

  const [editedTitle, setEditedTitle] = useState('');
  const [editedLyrics, setEditedLyrics] = useState('');
  const [editedInstruments, setEditedInstruments] = useState<string[]>([]);
  const [editedVoice, setEditedVoice] = useState<VoiceConfig>({ ...DEFAULT_VOICE_CONFIG });
  const [showVoiceInstPanel, setShowVoiceInstPanel] = useState(false);

  const [polishingLyrics, setPolishingLyrics] = useState(false);
  const [polishSummary, setPolishSummary] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Sync external track selection (e.g., clicking "Harmonizar" on a card in LibraryFeed)
  useEffect(() => {
    if (initialTrackId && tracks.some((t) => t.id === initialTrackId)) {
      setSelectedId(initialTrackId);
    }
  }, [initialTrackId, tracks]);

  // Keep valid selection if tracks change
  useEffect(() => {
    if ((!selectedId || !tracks.some((t) => t.id === selectedId)) && tracks.length > 0) {
      setSelectedId(tracks[0].id);
    }
  }, [selectedId, tracks]);

  const selectedTrack = useMemo(
    () => tracks.find((t) => t.id === selectedId) || null,
    [tracks, selectedId]
  );

  // Load selected track settings & run automatic studio diagnosis
  useEffect(() => {
    if (!selectedTrack) {
      setDiagnosis(null);
      return;
    }

    setEditedTitle(
      `${selectedTrack.title.replace(/\s*\((?:Harmonizada|Masterizada)[^)]*\)\s*$/i, '')} (Harmonizada Pro)`
    );
    setEditedLyrics(selectedTrack.lyrics || '');
    setEditedInstruments(selectedTrack.instruments || []);
    setEditedVoice({
      ...DEFAULT_VOICE_CONFIG,
      ...selectedTrack.voice,
      language: 'Português (Brasil)',
      naturalness: Math.max(94, selectedTrack.voice?.naturalness || 96),
    });
    setPolishSummary([]);
    setErrorMsg(null);

    let cancelled = false;
    setDiagnosing(true);
    musicEngineService
      .diagnoseTrack(selectedTrack.id)
      .then((diag) => {
        if (cancelled) return;
        setDiagnosis(diag);
        setProfile(diag.recommendedProfile);
        setBpm(diag.recommendedBpm);
        setMusicalKey(diag.recommendedKey);
        if (diag.recommendedInstruments.length > 0) {
          setEditedInstruments(diag.recommendedInstruments);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMsg((err as Error).message || 'Erro ao analisar faixa.');
        }
      })
      .finally(() => {
        if (!cancelled) setDiagnosing(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedTrack]);

  const filteredTracks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tracks.filter((t) => {
      const hay = `${t.title} ${t.genres.join(' ')} ${t.description}`.toLowerCase();
      if (pickerFilter === 'stories' && !t.isStory) return false;
      if (
        pickerFilter === 'worship' &&
        !/gospel|louvor|adora[cç][aã]o|worship|hino|pentecostal|deus|senhor/i.test(hay)
      ) {
        return false;
      }
      if (
        pickerFilter === 'romantic' &&
        !/rom[aâ]ntic|balada|seresta|bolero|amor|saudade|slow jam/i.test(hay)
      ) {
        return false;
      }
      if (!q) return true;
      return hay.includes(q);
    });
  }, [tracks, pickerFilter, search]);

  const handleSelectProfile = (pId: HarmonizeProfile) => {
    setProfile(pId);
    const cfg = PROFILES.find((p) => p.id === pId);
    if (cfg) {
      setBpm(cfg.defaultBpm);
      setMusicalKey(cfg.defaultKey);
    }
  };

  const handlePolishLyrics = async () => {
    if (!selectedTrack || !editedLyrics.trim()) return;
    setPolishingLyrics(true);
    setErrorMsg(null);
    try {
      const res = await musicEngineService.prepareHarmonizedLyrics({
        title: editedTitle || selectedTrack.title,
        lyrics: editedLyrics,
        genres: selectedTrack.genres,
        bpm,
        musicalKey,
        isStory: selectedTrack.isStory,
        preserveOriginalWords,
      });
      setEditedLyrics(res.polishedLyrics);
      setPolishSummary(res.changesSummary || []);
    } catch (err) {
      setErrorMsg((err as Error).message || 'Erro ao revisar letra em Português Brasileiro.');
    } finally {
      setPolishingLyrics(false);
    }
  };

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 18 * 1024 * 1024) {
      setErrorMsg('Arquivo muito grande (máximo 18 MB). Use MP3 ou WAV menor.');
      return;
    }
    setUploading(true);
    setErrorMsg(null);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Falha ao ler o arquivo selecionado.'));
        reader.readAsDataURL(file);
      });
      const uploaded = await musicEngineService.uploadAudioForHarmonize({
        filename: file.name,
        audioBase64: base64,
      });
      onTrackUploaded(uploaded);
      setSelectedId(uploaded.id);
    } catch (err) {
      setErrorMsg((err as Error).message || 'Erro ao importar áudio.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleRun = async () => {
    if (!selectedTrack) return;
    setErrorMsg(null);
    await onStartHarmonize({
      trackId: selectedTrack.id,
      mode: repairMode,
      profile,
      bpm,
      musicalKey,
      applyFfmpegMaster,
      fixInstruments,
      fixPtBr,
      preserveOriginalWords,
      title: editedTitle.trim() || undefined,
      lyrics: editedLyrics.trim() || undefined,
      genres: selectedTrack.genres,
      instruments: editedInstruments,
      voice: editedVoice,
      durationHint: Math.min(maxDurationSec, Math.max(60, selectedTrack.duration || 240)),
    });
  };

  return (
    <div className="space-y-4 pb-6">
      {/* Studio Banner */}
      <div className="relative overflow-hidden rounded-3xl border border-emerald-500/35 bg-gradient-to-br from-[#0F2422] via-[#151722] to-[#1A1624] p-5">
        <div className="pointer-events-none absolute -right-14 -top-14 h-44 w-44 rounded-full bg-emerald-500/20 blur-3xl" />
        <div className="relative space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-200">
              <Sliders className="h-3.5 w-3.5" />
              Estúdio de Harmonização, Sincronia & Masterização Pro
            </span>

            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".mp3,.wav,audio/mpeg,audio/wav"
                onChange={handleUploadFile}
                className="hidden"
              />
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-100 hover:bg-emerald-500/25 transition-all disabled:opacity-50"
              >
                {uploading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Upload className="h-3.5 w-3.5" />
                )}
                Importar MP3/WAV do PC
              </button>
            </div>
          </div>

          <p className="text-xs leading-relaxed text-zinc-300">
            Selecione qualquer <strong>História Cantada</strong>, <strong>Louvor</strong> ou{' '}
            <strong>música gerada pela IA</strong> abaixo. O estúdio faz um{' '}
            <strong>Raio-X automático</strong> e conserta harmonia entre voz e instrumentos,
            batidas fora do tempo (BPM travado), dicção/padrão Português Brasileiro e aplica{' '}
            <strong>masterização profissional real (-14 LUFS)</strong> preservando sua faixa
            original intacta!
          </p>
        </div>
      </div>

      {/* Inline Error */}
      {errorMsg && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
          <div className="flex-1">{errorMsg}</div>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="font-semibold text-rose-300 hover:text-white"
          >
            Fechar
          </button>
        </div>
      )}

      {/* STEP 1: Select Track from Library */}
      <div className="rounded-2xl border border-white/[0.08] bg-[#16161F] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-white">
              1. Escolha a Música ou Louvor para Consertar
            </h3>
            <p className="text-[11px] text-zinc-400">
              Clique em uma música da sua biblioteca (ou importe um MP3/WAV acima)
            </p>
          </div>
          <div className="flex flex-wrap gap-1">
            {(
              [
                ['all', 'Todas'],
                ['stories', 'Histórias'],
                ['worship', 'Louvores'],
                ['romantic', 'Românticas'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setPickerFilter(id)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-all ${
                  pickerFilter === id
                    ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/40'
                    : 'bg-white/[0.04] text-zinc-400 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar música ou louvor pelo nome ou estilo..."
            className="w-full rounded-xl border border-white/[0.08] bg-[#0D0D12] py-2 pl-9 pr-3 text-xs text-white placeholder-zinc-500 focus:border-emerald-500/45 focus:outline-none"
          />
        </div>

        {filteredTracks.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/10 bg-[#0D0D12]/60 p-6 text-center text-xs text-zinc-400">
            Nenhuma música encontrada neste filtro. Crie uma faixa ou importe um MP3/WAV acima.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
            {filteredTracks.map((t) => {
              const active = t.id === selectedId;
              const isPlayingThis = currentTrack?.id === t.id && isPlaying;
              return (
                <div
                  key={t.id}
                  onClick={() => setSelectedId(t.id)}
                  className={`flex cursor-pointer items-center gap-2.5 rounded-xl border p-2.5 transition-all ${
                    active
                      ? 'border-emerald-400/60 bg-emerald-500/15 shadow-md shadow-emerald-950/30'
                      : 'border-white/[0.07] bg-[#0D0D12]/90 hover:border-white/20'
                  }`}
                >
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onPlayTrack(t);
                    }}
                    className="relative h-11 w-11 shrink-0 overflow-hidden rounded-lg border border-white/10 bg-black/40"
                    title="Ouvir prévia"
                  >
                    <img
                      src={t.coverUrl}
                      alt={t.title}
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = '/icons/icon-192.png';
                      }}
                      className="h-full w-full object-cover"
                    />
                    <span className="absolute inset-0 flex items-center justify-center bg-black/40 text-white">
                      {isPlayingThis ? (
                        <Pause className="h-3.5 w-3.5 fill-current" />
                      ) : (
                        <Play className="h-3.5 w-3.5 fill-current ml-0.5" />
                      )}
                    </span>
                  </button>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <p className="truncate text-xs font-bold text-white">{t.title}</p>
                      {active && <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" />}
                    </div>
                    <div className="flex items-center gap-1.5 text-[10px] text-zinc-400 mt-0.5">
                      {t.isStory && <BookOpen className="h-3 w-3 text-violet-300 shrink-0" />}
                      <span className="truncate">{t.genres.slice(0, 2).join(' • ')}</span>
                      <span className="font-mono-code text-zinc-500">• {fmtDur(t.duration)}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* STEP 2: Automatic Diagnosis (Raio-X) */}
      {selectedTrack && (
        <div className="rounded-2xl border border-white/[0.08] bg-[#16161F] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AudioWaveform className="h-4 w-4 text-emerald-400" />
              <h3 className="text-sm font-bold text-white">
                2. Raio-X Automático de Estúdio — “{selectedTrack.title}”
              </h3>
            </div>
            {diagnosing ? (
              <span className="inline-flex items-center gap-1.5 text-xs text-emerald-300">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Analisando áudio, batida e Português...
              </span>
            ) : diagnosis ? (
              <div className="flex items-center gap-2">
                <span
                  className={`rounded-full border px-2.5 py-0.5 font-mono-code text-xs font-bold ${
                    diagnosis.qualityScore >= 80
                      ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                      : diagnosis.qualityScore >= 60
                      ? 'border-amber-500/40 bg-amber-500/15 text-amber-200'
                      : 'border-rose-500/40 bg-rose-500/15 text-rose-200'
                  }`}
                >
                  Nota Atual: {diagnosis.qualityScore}/100
                </span>
                {diagnosis.audioMetrics?.hasFfmpeg && (
                  <span className="rounded-full border border-cyan-500/35 bg-cyan-500/10 px-2 py-0.5 text-[10px] font-semibold text-cyan-200">
                    Master FFmpeg 48kHz Ativo
                  </span>
                )}
              </div>
            ) : null}
          </div>

          {diagnosis && (
            <>
              {/* Audio Technical Strip */}
              {diagnosis.audioMetrics &&
                (diagnosis.audioMetrics.sampleRate || diagnosis.audioMetrics.meanVolumeDb !== undefined) && (
                  <div className="flex flex-wrap gap-2 text-[11px] font-mono-code text-zinc-300 bg-[#0D0D12] border border-white/[0.06] rounded-xl px-3 py-2">
                    {diagnosis.audioMetrics.sampleRate && (
                      <span>Taxa: {(diagnosis.audioMetrics.sampleRate / 1000).toFixed(1)} kHz</span>
                    )}
                    {diagnosis.audioMetrics.meanVolumeDb !== undefined && (
                      <span>• Volume médio: {diagnosis.audioMetrics.meanVolumeDb.toFixed(1)} dB</span>
                    )}
                    {diagnosis.audioMetrics.maxVolumeDb !== undefined && (
                      <span>• Pico máx: {diagnosis.audioMetrics.maxVolumeDb.toFixed(1)} dB</span>
                    )}
                    <span>• Alvo Pro: -14.0 LUFS</span>
                  </div>
                )}

              {/* Detected Issues List */}
              <div className="space-y-2">
                {diagnosis.issues.map((iss) => (
                  <div
                    key={iss.id}
                    className={`flex items-start gap-2.5 rounded-xl border px-3 py-2.5 text-xs ${
                      iss.severity === 'high'
                        ? 'border-rose-500/30 bg-rose-500/[0.07] text-rose-100'
                        : iss.severity === 'medium'
                        ? 'border-amber-500/30 bg-amber-500/[0.07] text-amber-100'
                        : 'border-emerald-500/30 bg-emerald-500/[0.07] text-emerald-100'
                    }`}
                  >
                    {iss.severity === 'high' ? (
                      <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
                    ) : iss.severity === 'medium' ? (
                      <AlertCircle className="h-4 w-4 shrink-0 text-amber-400 mt-0.5" />
                    ) : (
                      <Info className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5" />
                    )}
                    <div>
                      <div className="font-semibold">{iss.title}</div>
                      <div className="text-[11px] opacity-85 mt-0.5 leading-snug">{iss.detail}</div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* STEP 3: Professional Repair & Harmonization Workbench */}
      {selectedTrack && (
        <div className="rounded-2xl border border-emerald-500/25 bg-[#16161F] p-4 space-y-4">
          <h3 className="text-sm font-bold text-white">
            3. Ferramentas de Correção & Harmonização Profissional
          </h3>

          {/* Repair Mode Toggle */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setRepairMode('reproduce');
                setEditedTitle(
                  `${selectedTrack.title.replace(/\s*\((?:Harmonizada|Masterizada)[^)]*\)\s*$/i, '')} (Harmonizada Pro)`
                );
              }}
              className={`rounded-2xl border p-3 text-left transition-all ${
                repairMode === 'reproduce'
                  ? 'border-emerald-400/60 bg-emerald-500/15 text-white shadow-md shadow-emerald-950/30'
                  : 'border-white/[0.08] bg-[#0D0D12] text-zinc-300 hover:border-white/20'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold">🎙️ Harmonizar & Regravar Pro</span>
                <span className="rounded-md bg-emerald-500/25 px-1.5 py-0.5 text-[10px] font-bold text-emerald-200">
                  Recomendado
                </span>
              </div>
              <p className="mt-1 text-[11px] text-zinc-400 leading-snug">
                Conserta voz fora de harmonia, batidas erradas (BPM travado), palavras fora do
                padrão PT-BR e aplica masterização real no final.
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                setRepairMode('master-only');
                setEditedTitle(
                  `${selectedTrack.title.replace(/\s*\((?:Harmonizada|Masterizada)[^)]*\)\s*$/i, '')} (Masterizada Pro)`
                );
              }}
              className={`rounded-2xl border p-3 text-left transition-all ${
                repairMode === 'master-only'
                  ? 'border-amber-400/60 bg-amber-500/15 text-white shadow-md shadow-amber-950/30'
                  : 'border-white/[0.08] bg-[#0D0D12] text-zinc-300 hover:border-white/20'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold">🎚️ Masterizar Áudio Atual</span>
                <span className="rounded-md bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-200">
                  Instantâneo
                </span>
              </div>
              <p className="mt-1 text-[11px] text-zinc-400 leading-snug">
                Mantém a gravação exata como está e aplica EQ de presença vocal, limpeza de
                graves, compressor e volume -14 LUFS em segundos.
              </p>
            </button>
          </div>

          {/* Studio Profile Cards */}
          <div className="space-y-2">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Perfil de Harmonia & Masterização
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {PROFILES.map((p) => {
                const active = profile === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleSelectProfile(p.id)}
                    className={`rounded-xl border p-2.5 text-left transition-all ${
                      active
                        ? 'border-emerald-400/60 bg-emerald-500/15 text-white'
                        : 'border-white/[0.07] bg-[#0D0D12] text-zinc-300 hover:border-white/20'
                    }`}
                  >
                    <div className="text-xs font-bold">{p.label}</div>
                    <div className="mt-0.5 text-[10px] text-zinc-400 leading-snug">{p.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* BPM Lock + Musical Key + Title */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl border border-white/[0.08] bg-[#0D0D12] p-3 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-zinc-300">Trava de Batida (BPM)</span>
                <span className="font-mono-code font-bold text-emerald-300">{bpm} BPM</span>
              </div>
              <input
                type="range"
                min={58}
                max={145}
                step={2}
                value={bpm}
                disabled={repairMode === 'master-only'}
                onChange={(e) => setBpm(Number(e.target.value))}
                className="studio-slider w-full disabled:opacity-40"
              />
            </div>

            <div className="rounded-xl border border-white/[0.08] bg-[#0D0D12] p-3 space-y-1.5">
              <label className="text-xs font-semibold text-zinc-300">Tom Musical (Harmonia)</label>
              <select
                value={musicalKey}
                disabled={repairMode === 'master-only'}
                onChange={(e) => setMusicalKey(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-[#16161F] px-2.5 py-1.5 text-xs text-white focus:border-emerald-400 focus:outline-none disabled:opacity-40"
              >
                {MUSICAL_KEYS.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            </div>

            <div className="rounded-xl border border-white/[0.08] bg-[#0D0D12] p-3 space-y-1.5">
              <label className="text-xs font-semibold text-zinc-300">Título da Nova Versão</label>
              <input
                type="text"
                value={editedTitle}
                onChange={(e) => setEditedTitle(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-[#16161F] px-2.5 py-1.5 text-xs text-white focus:border-emerald-400 focus:outline-none"
              />
            </div>
          </div>

          {/* Repair Checkboxes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {[
              {
                checked: fixPtBr,
                onChange: setFixPtBr,
                label: 'Corrigir Português Brasileiro & Dicção Vocal',
                sub: 'Trava vocal_language="pt", guia fonético e tira "reza" → "oração"',
                disabled: repairMode === 'master-only',
              },
              {
                checked: preserveOriginalWords,
                onChange: setPreserveOriginalWords,
                label: 'Preservar ao máximo a letra original',
                sub: 'Mantém seu sentido, fé e história intactos sem inventar nada',
                disabled: repairMode === 'master-only',
              },
              {
                checked: fixInstruments,
                onChange: setFixInstruments,
                label: 'Remover instrumentos conflitantes',
                sub: 'Evita duas baterias juntas ou excesso de instrumentos embolados',
                disabled: repairMode === 'master-only',
              },
              {
                checked: applyFfmpegMaster,
                onChange: setApplyFfmpegMaster,
                label: 'Aplicar Masterização Real de Estúdio (-14 LUFS)',
                sub: 'EQ vocal, limpeza de graves, compressão e limiter anti-distorção',
                disabled: false,
              },
            ].map((item, idx) => (
              <label
                key={idx}
                className={`flex items-start gap-2.5 rounded-xl border border-white/[0.07] bg-[#0D0D12]/80 p-2.5 cursor-pointer ${
                  item.disabled ? 'opacity-45 pointer-events-none' : 'hover:border-emerald-500/35'
                }`}
              >
                <input
                  type="checkbox"
                  checked={item.checked}
                  onChange={(e) => item.onChange(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-emerald-500 rounded"
                />
                <div className="text-xs">
                  <div className="font-semibold text-white">{item.label}</div>
                  <div className="text-[10px] text-zinc-400 mt-0.5">{item.sub}</div>
                </div>
              </label>
            ))}
          </div>

          {/* PT-BR Lyrics Polish & Side-by-Side Editor (in Reproduce mode) */}
          {repairMode === 'reproduce' && !selectedTrack.instrumentalOnly && (
            <div className="rounded-xl border border-white/[0.08] bg-[#0D0D12] p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-white">
                    Letra Alinhada ao Compasso (PT-BR)
                  </div>
                  <p className="text-[10px] text-zinc-400">
                    Revise com 1 clique antes de gravar ou edite qualquer palavra manualmente
                  </p>
                </div>
                <button
                  type="button"
                  disabled={polishingLyrics || !editedLyrics.trim()}
                  onClick={handlePolishLyrics}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/45 bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-45"
                >
                  {polishingLyrics ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Wand2 className="h-3.5 w-3.5" />
                  )}
                  ✨ Revisar & Alinhar Letra PT-BR Agora
                </button>
              </div>

              {polishSummary.length > 0 && (
                <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/[0.08] p-2.5 space-y-1">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-300">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Correções aplicadas na letra:
                  </div>
                  {polishSummary.map((s, i) => (
                    <div key={i} className="text-[11px] text-emerald-100/90">
                      • {s}
                    </div>
                  ))}
                </div>
              )}

              <textarea
                rows={7}
                value={editedLyrics}
                onChange={(e) => setEditedLyrics(e.target.value)}
                placeholder="Cole ou edite a letra da música aqui..."
                className="w-full rounded-xl border border-white/[0.08] bg-[#14141E] p-3 text-xs leading-relaxed text-zinc-100 focus:border-emerald-400/50 focus:outline-none"
              />
            </div>
          )}

          {/* Optional Fine-tune Voice & Instruments */}
          {repairMode === 'reproduce' && (
            <div className="rounded-xl border border-white/[0.08] bg-[#101018] overflow-hidden">
              <button
                type="button"
                onClick={() => setShowVoiceInstPanel(!showVoiceInstPanel)}
                className="flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs font-semibold text-zinc-200 hover:bg-white/[0.02]"
              >
                <span className="flex items-center gap-2">
                  <Music2 className="h-3.5 w-3.5 text-amber-400" />
                  Ajustar Voz e Instrumentos da Versão Harmonizada ({editedInstruments.length}{' '}
                  instrumentos • {editedVoice.formation})
                </span>
                {showVoiceInstPanel ? (
                  <ChevronUp className="h-4 w-4 text-zinc-400" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-zinc-400" />
                )}
              </button>
              {showVoiceInstPanel && (
                <div className="border-t border-white/[0.07] p-3.5 space-y-4">
                  <VoiceBank value={editedVoice} onChange={setEditedVoice} />
                  <InstrumentBank
                    selected={editedInstruments}
                    onChange={setEditedInstruments}
                  />
                </div>
              )}
            </div>
          )}

          {/* Main CTA */}
          <button
            type="button"
            disabled={isBusy || !selectedTrack}
            onClick={handleRun}
            className={`flex w-full items-center justify-center gap-2.5 rounded-2xl px-6 py-4 text-base font-bold shadow-xl transition-all hover:brightness-110 active:scale-[0.99] disabled:opacity-50 ${
              repairMode === 'master-only'
                ? 'bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 text-[#0D0D12] shadow-amber-500/20'
                : 'bg-gradient-to-r from-emerald-500 via-teal-400 to-amber-400 text-[#0D0D12] shadow-emerald-500/25'
            }`}
          >
            {isBusy ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : repairMode === 'master-only' ? (
              <Zap className="h-5 w-5" />
            ) : (
              <Sparkles className="h-5 w-5" />
            )}
            <span>
              {repairMode === 'master-only'
                ? '🎚️ Masterizar Áudio Atual para Nível Profissional'
                : '🎛️ Consertar, Harmonizar & Masterizar (Nível Profissional)'}
            </span>
          </button>
        </div>
      )}
    </div>
  );
};
