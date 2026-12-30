import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Layers,
  Loader2,
  Music,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  Star,
  Trash2,
  Wand2,
} from 'lucide-react';
import { STORY_TEMPLATES, STORY_TONES } from '../data/presets';
import { DEFAULT_VOICE_CONFIG } from '../data/voices';
import { musicEngineService } from '../services/musicEngineService';
import { LyricVariation, SagaChapterPlan, SagaPlanResponse, StoryFidelityMode, VoiceConfig } from '../types/music';
import { formatMinSec, guardLyricsForDuration } from '../utils/durationGuard';
import { GenreSelector } from './GenreSelector';
import { InstrumentBank } from './InstrumentBank';
import { VoiceBank } from './VoiceBank';

interface StoryModeViewProps {
  onGenerateSingleStory: (payload: {
    title: string;
    storyText: string;
    storyTone: string;
    storyArrangement: 'cinematic' | 'intimate' | 'groove';
    storyFidelity: StoryFidelityMode;
    lyrics: string;
    genres: string[];
    instruments: string[];
    voice: VoiceConfig;
    negativePrompt: string;
  }) => Promise<void>;
  onGenerateSaga: (payload: {
    sagaTitle: string;
    storyText: string;
    storyTone: string;
    storyArrangement: 'cinematic' | 'intimate' | 'groove';
    genres: string[];
    instruments: string[];
    voice: VoiceConfig;
    negativePrompt: string;
    chapters: SagaChapterPlan[];
  }) => Promise<void>;
  isBusy: boolean;
  maxDurationSec?: number;
}

export const StoryModeView: React.FC<StoryModeViewProps> = ({
  onGenerateSingleStory,
  onGenerateSaga,
  isBusy,
  maxDurationSec = 300,
}) => {
  const [storyMode, setStoryMode] = useState<'single' | 'saga'>('single');
  const [title, setTitle] = useState('');
  const [storyText, setStoryText] = useState('');
  const [storyTone, setStoryTone] = useState(STORY_TONES[0].id);
  const [storyArrangement, setStoryArrangement] = useState<'cinematic' | 'intimate' | 'groove'>('cinematic');
  const [storyFidelity, setStoryFidelity] = useState<StoryFidelityMode>('faithful');
  const [chapterCount, setChapterCount] = useState(3);
  const [genres, setGenres] = useState<string[]>(['MPB', 'Acústico/Unplugged']);
  const [instruments, setInstruments] = useState<string[]>([
    'Violão de Aço',
    'Piano de Cauda',
    'Violino',
    'Contrabaixo Acústico',
  ]);
  const [voice, setVoice] = useState<VoiceConfig>({
    ...DEFAULT_VOICE_CONFIG,
    emotion: 82,
    naturalness: 98,
  });
  const [negativePrompt, setNegativePrompt] = useState(
    'sem voz robótica, sem autotune excessivo, sem vocais artificiais'
  );
  const [singleLyrics, setSingleLyrics] = useState('');
  const [showDnaControls, setShowDnaControls] = useState(false);
  const [adaptingLyrics, setAdaptingLyrics] = useState(false);
  const [planningSaga, setPlanningSaga] = useState(false);
  const [sagaPlan, setSagaPlan] = useState<SagaPlanResponse | null>(null);

  // Multi-option Lyric Generator state (paste story excerpt -> compare & choose the best!)
  const [variations, setVariations] = useState<LyricVariation[]>([]);
  const [loadingVariations, setLoadingVariations] = useState(false);
  const [selectedVariationId, setSelectedVariationId] = useState<string | null>(null);
  const [favoriteVariationIds, setFavoriteVariationIds] = useState<string[]>([]);
  const [expandedVariationIds, setExpandedVariationIds] = useState<string[]>([]);
  const [filterOnlyFavorites, setFilterOnlyFavorites] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const applyTemplate = (tpl: (typeof STORY_TEMPLATES)[number]) => {
    setTitle(tpl.label);
    setStoryText(tpl.story);
    setStoryTone(tpl.tone);
    setGenres(tpl.genres);
    setInstruments(tpl.instruments);
    setSingleLyrics('');
    setSagaPlan(null);
    setVariations([]);
    setSelectedVariationId(null);
    setFavoriteVariationIds([]);
    setExpandedVariationIds([]);
    setFilterOnlyFavorites(false);
    setErrorMsg(null);
  };

  const handleGenerateVariations = async (append: boolean) => {
    if (!storyText.trim()) return;
    setLoadingVariations(true);
    setErrorMsg(null);
    try {
      const existingTitles = append ? variations.map((v) => v.title) : [];
      const res = await musicEngineService.generateStoryLyricVariations({
        storyExcerpt: storyText.trim(),
        genres,
        instruments,
        voice,
        storyTone,
        storyFidelity,
        count: 3,
        existingTitles,
      });
      const incoming = res.variations || [];
      if (incoming.length === 0) {
        setErrorMsg('Não foi possível gerar opções de letra agora. Tente novamente.');
        return;
      }

      if (append) {
        setVariations((prev) => [...prev, ...incoming]);
        setExpandedVariationIds((prev) => [...prev, incoming[0].id]);
        setFilterOnlyFavorites(false);
      } else {
        setVariations(incoming);
        setFavoriteVariationIds([]);
        setFilterOnlyFavorites(false);
        setSelectedVariationId(incoming[0].id);
        setExpandedVariationIds([incoming[0].id]);
        setSingleLyrics(incoming[0].lyrics);
        if (!title.trim()) setTitle(incoming[0].title);
      }
    } catch (err) {
      setErrorMsg((err as Error).message || 'Erro ao criar opções de letra a partir da história.');
    } finally {
      setLoadingVariations(false);
    }
  };

  const handleSelectVariation = (v: LyricVariation) => {
    setSelectedVariationId(v.id);
    setTitle(v.title);
    setSingleLyrics(v.lyrics);
    if (!expandedVariationIds.includes(v.id)) {
      setExpandedVariationIds((prev) => [...prev, v.id]);
    }
  };

  const toggleFavoriteVariation = (id: string) => {
    setFavoriteVariationIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleExpandVariation = (id: string) => {
    setExpandedVariationIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleAdaptSingleLyrics = async () => {
    if (!storyText.trim()) return;
    setAdaptingLyrics(true);
    setErrorMsg(null);
    try {
      const res = await musicEngineService.generateLyrics({
        prompt: storyText,
        genres,
        instruments,
        voice,
        isStory: true,
        storyTone,
        storyFidelity,
      });
      if (!title.trim()) setTitle(res.title);
      setSingleLyrics(res.lyrics);
      setSelectedVariationId(null);
    } catch (err) {
      setErrorMsg((err as Error).message || 'Erro ao adaptar letra narrativa.');
    } finally {
      setAdaptingLyrics(false);
    }
  };

  const handlePlanSaga = async () => {
    if (!storyText.trim()) return;
    setPlanningSaga(true);
    setErrorMsg(null);
    try {
      const plan = await musicEngineService.planStorySaga({
        storyText,
        storyTone,
        chapterCount,
        genres,
        instruments,
        voice,
      });
      setSagaPlan(plan);
    } catch (err) {
      setErrorMsg((err as Error).message || 'Erro ao planejar os capítulos da saga.');
    } finally {
      setPlanningSaga(false);
    }
  };

  const updateChapter = (idx: number, patch: Partial<SagaChapterPlan>) => {
    if (!sagaPlan) return;
    const nextChapters = sagaPlan.chapters.map((ch, i) => (i === idx ? { ...ch, ...patch } : ch));
    setSagaPlan({ ...sagaPlan, chapters: nextChapters });
  };

  const visibleVariations = useMemo(() => {
    if (!filterOnlyFavorites) return variations;
    return variations.filter((v) => favoriteVariationIds.includes(v.id));
  }, [variations, filterOnlyFavorites, favoriteVariationIds]);

  const lyricsEstimate = useMemo(() => {
    if (!singleLyrics.trim()) return null;
    return guardLyricsForDuration(singleLyrics, maxDurationSec);
  }, [singleLyrics, maxDurationSec]);

  const storyWordCount = useMemo(() => {
    const trimmed = storyText.trim();
    return trimmed ? trimmed.split(/\s+/).length : 0;
  }, [storyText]);

  const looksLikeReadyLyrics = useMemo(() => {
    const t = storyText.trim();
    if (!t) return false;
    if (/\[(?:intro|verso|pr[eé]-?refr[aã]o|refr[aã]o|ponte|solo|outro|final|verse|chorus|bridge)/i.test(t)) {
      return true;
    }
    const lines = t.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (lines.length >= 6) {
      const shortCount = lines.filter((l) => l.length <= 72).length;
      if (shortCount / lines.length >= 0.78) return true;
    }
    return false;
  }, [storyText]);

  return (
    <div className="space-y-4 pb-6">
      {/* Story Header Banner */}
      <div className="relative overflow-hidden rounded-3xl border border-violet-500/30 bg-gradient-to-br from-[#1C1430] via-[#16161F] to-[#1A151B] p-5">
        <div className="pointer-events-none absolute -right-14 -top-14 h-44 w-44 rounded-full bg-violet-500/20 blur-3xl" />
        <div className="relative space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-400/35 bg-violet-500/15 px-3 py-1 text-xs font-semibold text-violet-200">
              <BookOpen className="h-3.5 w-3.5" />
              Estúdio de Histórias Cantadas
            </span>

            {/* Single vs Saga Toggle */}
            <div className="inline-flex rounded-xl border border-white/10 bg-[#0D0D12] p-1">
              <button
                type="button"
                onClick={() => setStoryMode('single')}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                  storyMode === 'single'
                    ? 'bg-gradient-to-r from-violet-500 to-amber-500 text-white shadow-sm'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <Music className="h-3.5 w-3.5" />
                Faixa Única (até 10 min na L4)
              </button>
              <button
                type="button"
                onClick={() => setStoryMode('saga')}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                  storyMode === 'saga'
                    ? 'bg-gradient-to-r from-violet-500 to-rose-500 text-white shadow-sm'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <Layers className="h-3.5 w-3.5" />
                Modo Saga (Capítulos)
              </button>
            </div>
          </div>

          <p className="text-xs leading-relaxed text-zinc-300">
            {storyMode === 'single'
              ? 'Cole apenas uma parte da sua história (ou o texto completo) e peça para a IA montar várias opções diferentes de letra cantada. Você pode gerar quantas rodadas quiser, favoritar as melhores e transformar a escolhida em música!'
              : 'Transforme uma história maior em um álbum musical de 2 a 10 capítulos sequenciais (até ~50+ minutos contínuos!) — mantendo o mesmo DNA Musical (mesma voz, instrumentos e clima) do começo ao grande final.'}
          </p>
        </div>
      </div>

      {/* Quick Story Templates */}
      <div className="rounded-2xl border border-white/[0.08] bg-[#16161F] p-4 space-y-2.5">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
          Modelos Rápidos de Inspiração (clique para preencher)
        </p>
        <div className="flex flex-wrap gap-1.5">
          {STORY_TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => applyTemplate(tpl)}
              className="rounded-xl border border-violet-500/25 bg-violet-500/[0.07] px-3 py-1.5 text-xs font-medium text-violet-200 hover:border-violet-400/50 hover:bg-violet-500/15 transition-all"
            >
              📖 {tpl.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Story / Excerpt Input */}
      <div className="rounded-2xl border border-white/[0.08] bg-[#16161F] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <label className="text-sm font-semibold text-white">
              Cole parte de uma história (ou a história completa)
            </label>
            <p className="text-[11px] text-zinc-400 mt-0.5">
              Pode ser um parágrafo, cena de livro, relato real, passagem bíblica ou conto inteiro.
            </p>
          </div>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={storyMode === 'saga' ? 'Nome da Saga (opcional)' : 'Título da Música (opcional)'}
            className="w-full sm:w-64 rounded-xl border border-white/[0.08] bg-[#0D0D12] px-3 py-1.5 text-xs text-white placeholder-zinc-500 focus:border-violet-500/50 focus:outline-none"
          />
        </div>

        <textarea
          rows={5}
          value={storyText}
          onChange={(e) => setStoryText(e.target.value)}
          placeholder="Cole aqui o trecho da história que você quer transformar em música... A IA vai respeitar os nomes, lugares e sentimentos do trecho e criar várias versões diferentes de letra para você escolher a melhor!"
          className="w-full rounded-xl border border-white/[0.08] bg-[#0D0D12] p-3.5 text-sm leading-relaxed text-white placeholder-zinc-500 focus:border-violet-500/50 focus:outline-none"
        />

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-500">
          <div className="flex flex-wrap items-center gap-2">
            <span>{storyWordCount > 0 ? `${storyWordCount} palavras coladas` : 'Aguardando trecho ou letra'}</span>
            {looksLikeReadyLyrics && storyFidelity !== 'creative' && (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                <Check className="h-3 w-3" />
                Letra pronta detectada — vai cantar suas palavras exatas sem reescrever!
              </span>
            )}
          </div>
          {storyText.trim().length > 0 && (
            <button
              type="button"
              onClick={() => {
                setStoryText('');
                setVariations([]);
                setSingleLyrics('');
                setSelectedVariationId(null);
                setFavoriteVariationIds([]);
              }}
              className="text-zinc-400 hover:text-rose-300 transition-colors"
            >
              Limpar texto
            </button>
          )}
        </div>

        {/* Fidelity Control: Preserve User's Exact Lyrics / Words */}
        {storyMode === 'single' && (
          <div className="space-y-2 pt-2 border-t border-white/[0.06]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
                🔒 Fidelidade à Sua Letra / História
              </span>
              <span className="text-[10px] text-zinc-400">
                Escolha o quanto a IA pode mexer no texto enviado
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
              {(
                [
                  {
                    id: 'exact' as const,
                    label: '📌 Texto Exato (0% alteração)',
                    desc: 'Canta exatamente as palavras que você colou, sem a IA mudar nada',
                  },
                  {
                    id: 'faithful' as const,
                    label: '🔒 Fiel ao Máximo (Padrão)',
                    desc: 'Se for letra pronta, mantém exata; se for história, preserva suas frases e sentido',
                  },
                  {
                    id: 'creative' as const,
                    label: '✨ Criativo (Expandir com IA)',
                    desc: 'Deixa a IA reescrever e criar novas rimas a partir da sua ideia',
                  },
                ] as const
              ).map((opt) => {
                const active = storyFidelity === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setStoryFidelity(opt.id)}
                    className={`rounded-xl border px-3 py-2 text-left transition-all ${
                      active
                        ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-100'
                        : 'border-white/[0.07] bg-[#0D0D12]/80 text-zinc-300 hover:border-white/20'
                    }`}
                  >
                    <div className="text-xs font-semibold">{opt.label}</div>
                    <div className="mt-0.5 text-[10px] text-zinc-400 leading-snug">{opt.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Narrative Tone & Chapter Count */}
        <div className="space-y-2 pt-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Tom Narrativo da História
            </span>
            {storyMode === 'saga' && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs text-zinc-400">Capítulos:</span>
                {[2, 3, 4, 5, 6, 8, 10].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setChapterCount(n)}
                    className={`h-7 min-w-[28px] px-1.5 rounded-lg text-xs font-bold transition-all ${
                      chapterCount === n
                        ? 'bg-violet-500 text-white shadow-sm shadow-violet-500/40'
                        : 'bg-[#0D0D12] border border-white/10 text-zinc-400 hover:text-white'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
            {STORY_TONES.map((t) => {
              const active = storyTone === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setStoryTone(t.id)}
                  className={`rounded-xl border px-3 py-2 text-left transition-all ${
                    active
                      ? 'border-violet-400/50 bg-violet-500/15 text-violet-100'
                      : 'border-white/[0.07] bg-[#0D0D12]/80 text-zinc-300 hover:border-white/20'
                  }`}
                >
                  <div className="text-xs font-semibold">{t.label}</div>
                  <div className="mt-0.5 text-[10px] text-zinc-500 line-clamp-1">{t.desc}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Vocal + Instrumental Alignment Mode */}
        <div className="space-y-2 pt-2 border-t border-white/[0.06]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-300">
              🎛️ Alinhamento Vocal + Instrumentos
            </span>
            <span className="rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
              Sincronia de Estúdio Ativa
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
            {(
              [
                {
                  id: 'cinematic' as const,
                  label: 'Crescendo Cinematográfico',
                  desc: 'Verso suave dando espaço à voz, refrão e clímax explosivos juntos',
                },
                {
                  id: 'intimate' as const,
                  label: 'Voz em Primeiro Plano',
                  desc: 'Arranjo delicado respirando junto com cada frase cantada',
                },
                {
                  id: 'groove' as const,
                  label: 'Banda Completa Travada',
                  desc: 'Ritmo, baixo e instrumentos colados no tempo da voz do início ao fim',
                },
              ] as const
            ).map((opt) => {
              const active = storyArrangement === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setStoryArrangement(opt.id)}
                  className={`rounded-xl border px-3 py-2 text-left transition-all ${
                    active
                      ? 'border-amber-400/60 bg-amber-500/15 text-amber-100'
                      : 'border-white/[0.07] bg-[#0D0D12]/80 text-zinc-300 hover:border-white/20'
                  }`}
                >
                  <div className="text-xs font-semibold">{opt.label}</div>
                  <div className="mt-0.5 text-[10px] text-zinc-400 leading-snug">{opt.desc}</div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Collapsible Musical DNA (Genres, Voice, Instruments) */}
      <div className="rounded-2xl border border-white/[0.08] bg-[#16161F] overflow-hidden">
        <button
          type="button"
          onClick={() => setShowDnaControls(!showDnaControls)}
          className="flex w-full items-center justify-between px-4 py-3.5 text-left hover:bg-white/[0.02]"
        >
          <div className="space-y-0.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <SlidersHorizontal className="h-4 w-4 text-amber-400" />
              DNA Musical da História (Voz, Gêneros e Instrumentos)
            </div>
            <p className="text-xs text-zinc-400">
              {genres.join(' + ')} • {voice.formation} ({voice.timbre}) • {instruments.length}{' '}
              instrumentos
            </p>
          </div>
          {showDnaControls ? (
            <ChevronUp className="h-4 w-4 text-zinc-400" />
          ) : (
            <ChevronDown className="h-4 w-4 text-zinc-400" />
          )}
        </button>

        {showDnaControls && (
          <div className="border-t border-white/[0.07] p-4 space-y-4 bg-[#101018]">
            <GenreSelector selected={genres} onChange={setGenres} compact />
            <VoiceBank value={voice} onChange={setVoice} />
            <InstrumentBank selected={instruments} onChange={setInstruments} />
            <div>
              <label className="text-xs font-semibold text-zinc-300">O que evitar na gravação</label>
              <input
                type="text"
                value={negativePrompt}
                onChange={(e) => setNegativePrompt(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-[#0D0D12] px-3 py-2 text-xs text-white focus:border-amber-500/50 focus:outline-none"
              />
            </div>
          </div>
        )}
      </div>

      {/* Inline Error Banner */}
      {errorMsg && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
          <div className="flex-1">{errorMsg}</div>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="text-rose-300 hover:text-white font-semibold"
          >
            Fechar
          </button>
        </div>
      )}

      {/* SINGLE STORY MODE FLOW — MULTI-OPTION LYRIC STUDIO */}
      {storyMode === 'single' && (
        <div className="space-y-4">
          {/* Action Bar: Generate 3 Options / Create More Options / Quick 1 Option */}
          <div className="rounded-2xl border border-amber-500/30 bg-gradient-to-br from-[#1C172B] via-[#16161F] to-[#1D1615] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="flex items-center gap-1.5 text-sm font-bold text-white">
                  <Wand2 className="h-4 w-4 text-amber-400" />
                  Oficina de Letras (Compare e Escolha a Melhor)
                </h3>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  A IA cria 3 versões diferentes da letra a partir do trecho colado. Quer mais ideias? Clique em <strong>Criar Mais 3 Opções</strong> quantas vezes quiser!
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={loadingVariations || !storyText.trim()}
                onClick={() => handleGenerateVariations(false)}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-rose-500 px-4 py-2.5 text-xs font-bold text-[#0D0D12] shadow-md shadow-amber-500/20 hover:brightness-110 transition-all disabled:opacity-40"
              >
                {loadingVariations ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : variations.length > 0 ? (
                  <RefreshCw className="h-4 w-4" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                {variations.length > 0 ? 'Gerar 3 Novas Opções (Recomeçar)' : '✨ Montar 3 Opções de Letra'}
              </button>

              {variations.length > 0 && (
                <button
                  type="button"
                  disabled={loadingVariations || !storyText.trim()}
                  onClick={() => handleGenerateVariations(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-violet-400/50 bg-violet-500/20 px-4 py-2.5 text-xs font-bold text-violet-100 hover:bg-violet-500/30 transition-all disabled:opacity-40"
                >
                  {loadingVariations ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Plus className="h-4 w-4 text-violet-300" />
                  )}
                  Criar Mais 3 Opções ({variations.length} criadas)
                </button>
              )}

              <button
                type="button"
                disabled={adaptingLyrics || loadingVariations || !storyText.trim()}
                onClick={handleAdaptSingleLyrics}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 text-xs font-medium text-zinc-300 hover:border-white/25 hover:text-white disabled:opacity-40"
              >
                {adaptingLyrics ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Wand2 className="h-3.5 w-3.5 text-zinc-400" />
                )}
                1 Letra Rápida
              </button>
            </div>

            {/* Generated Variations Gallery */}
            {variations.length > 0 && (
              <div className="space-y-3 pt-2 border-t border-white/[0.08]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setFilterOnlyFavorites(false)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-all ${
                        !filterOnlyFavorites
                          ? 'bg-amber-500/20 text-amber-200 border border-amber-500/40'
                          : 'text-zinc-400 hover:text-white bg-white/[0.04]'
                      }`}
                    >
                      Todas ({variations.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setFilterOnlyFavorites(true)}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-all ${
                        filterOnlyFavorites
                          ? 'bg-amber-500/20 text-amber-200 border border-amber-500/40'
                          : 'text-zinc-400 hover:text-white bg-white/[0.04]'
                      }`}
                    >
                      <Star className="h-3 w-3 text-amber-400 fill-amber-400" />
                      Melhores ({favoriteVariationIds.length})
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setVariations([]);
                      setSelectedVariationId(null);
                      setFavoriteVariationIds([]);
                      setExpandedVariationIds([]);
                      setFilterOnlyFavorites(false);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] text-zinc-500 hover:text-rose-300 transition-colors"
                  >
                    <Trash2 className="h-3 w-3" />
                    Limpar opções
                  </button>
                </div>

                {visibleVariations.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-white/10 bg-[#0D0D12]/70 p-4 text-center text-xs text-zinc-400">
                    Você ainda não marcou nenhuma letra com ⭐. Clique na estrela nas opções que mais gostar para filtrar suas favoritas aqui!
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {visibleVariations.map((v) => {
                      const originalIndex = variations.findIndex((item) => item.id === v.id) + 1;
                      const isSelected = selectedVariationId === v.id;
                      const isFav = favoriteVariationIds.includes(v.id);
                      const isExpanded = expandedVariationIds.includes(v.id);
                      const est = guardLyricsForDuration(v.lyrics, maxDurationSec);

                      return (
                        <div
                          key={v.id}
                          className={`rounded-2xl border p-3.5 transition-all space-y-2.5 ${
                            isSelected
                              ? 'border-emerald-400/60 bg-gradient-to-br from-emerald-500/[0.12] via-[#131420] to-[#16161F] shadow-lg shadow-emerald-950/20'
                              : 'border-white/[0.09] bg-[#0D0D12]/90 hover:border-violet-400/40'
                          }`}
                        >
                          {/* Card Top Row */}
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="space-y-1 min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="rounded-md bg-violet-500/20 border border-violet-400/35 px-2 py-0.5 font-mono-code text-[10px] font-bold text-violet-200">
                                  OPÇÃO #{originalIndex}
                                </span>
                                <span className="rounded-md bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
                                  {v.angle}
                                </span>
                                <span className="rounded-md bg-white/[0.06] px-2 py-0.5 font-mono-code text-[10px] text-zinc-300">
                                  ~{formatMinSec(est.estimatedSeconds)}
                                </span>
                                {isSelected && (
                                  <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/20 border border-emerald-400/40 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                                    <Check className="h-3 w-3" />
                                    Selecionada
                                  </span>
                                )}
                              </div>
                              <h4 className="font-display text-sm font-bold text-white">
                                {v.title}
                              </h4>
                              {v.hookPreview && (
                                <p className="text-xs italic text-amber-200/85 leading-snug">
                                  “{v.hookPreview}”
                                </p>
                              )}
                            </div>

                            {/* Star / Expand controls */}
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => toggleFavoriteVariation(v.id)}
                                title={isFav ? 'Remover das melhores' : 'Marcar como uma das melhores'}
                                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition-all ${
                                  isFav
                                    ? 'border-amber-400/50 bg-amber-500/20 text-amber-200'
                                    : 'border-white/10 bg-white/[0.04] text-zinc-400 hover:text-amber-200'
                                }`}
                              >
                                <Star className={`h-3.5 w-3.5 ${isFav ? 'fill-amber-400 text-amber-400' : ''}`} />
                                {isFav ? 'Melhor' : 'Favoritar'}
                              </button>
                              <button
                                type="button"
                                onClick={() => toggleExpandVariation(v.id)}
                                className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-[11px] font-medium text-zinc-300 hover:text-white"
                              >
                                {isExpanded ? (
                                  <>
                                    <EyeOff className="h-3.5 w-3.5" />
                                    Ocultar
                                  </>
                                ) : (
                                  <>
                                    <Eye className="h-3.5 w-3.5" />
                                    Ler letra
                                  </>
                                )}
                              </button>
                            </div>
                          </div>

                          {/* Expandable Full Lyrics */}
                          {isExpanded && (
                            <pre className="max-h-60 overflow-y-auto whitespace-pre-wrap rounded-xl border border-white/[0.07] bg-[#14141E] p-3 font-sans text-xs leading-relaxed text-zinc-200">
                              {v.lyrics}
                            </pre>
                          )}

                          {/* Action Buttons: Pick to Edit OR Generate Music Directly */}
                          <div className="flex flex-wrap items-center gap-2 pt-0.5">
                            <button
                              type="button"
                              onClick={() => handleSelectVariation(v)}
                              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition-all ${
                                isSelected
                                  ? 'border border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                                  : 'border border-white/15 bg-white/[0.06] text-white hover:border-emerald-400/50 hover:bg-emerald-500/15'
                              }`}
                            >
                              <Check className="h-3.5 w-3.5" />
                              {isSelected ? 'Letra Carregada para Edição' : 'Escolher & Editar Esta'}
                            </button>

                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => {
                                handleSelectVariation(v);
                                void onGenerateSingleStory({
                                  title: v.title,
                                  storyText: storyText.trim(),
                                  storyTone,
                                  storyArrangement,
                                  storyFidelity,
                                  lyrics: v.lyrics,
                                  genres,
                                  instruments,
                                  voice,
                                  negativePrompt,
                                });
                              }}
                              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-amber-500 px-3.5 py-2 text-xs font-bold text-white shadow-md shadow-violet-600/20 hover:brightness-110 disabled:opacity-45"
                            >
                              <Music className="h-3.5 w-3.5" />
                              Gerar Música com Esta
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Bottom quick "Create More" button after reading options */}
                <button
                  type="button"
                  disabled={loadingVariations || !storyText.trim()}
                  onClick={() => handleGenerateVariations(true)}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-violet-400/40 bg-violet-500/[0.08] py-2.5 text-xs font-bold text-violet-200 hover:bg-violet-500/15 transition-all disabled:opacity-40"
                >
                  {loadingVariations ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Plus className="h-4 w-4" />
                  )}
                  Não decidiu ainda? Criar Mais 3 Opções Diferentes
                </button>
              </div>
            )}
          </div>

          {/* Editable Chosen Lyrics Box */}
          {singleLyrics && (
            <div className="rounded-2xl border border-emerald-500/35 bg-[#12131E] p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-emerald-300">
                    ✍️ Letra Escolhida (você pode ajustar qualquer frase antes de gravar)
                  </span>
                </div>
                {lyricsEstimate && (
                  <span
                    className={`rounded-md px-2 py-0.5 font-mono-code text-[11px] font-semibold ${
                      lyricsEstimate.wasTrimmed
                        ? 'bg-amber-500/20 text-amber-200 border border-amber-400/40'
                        : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                    }`}
                  >
                    Duração estimada: ~{formatMinSec(lyricsEstimate.estimatedSeconds)}
                    {lyricsEstimate.wasTrimmed ? ` (excesso será ajustado p/ ${formatMinSec(maxDurationSec)})` : ''}
                  </span>
                )}
              </div>
              <textarea
                rows={8}
                value={singleLyrics}
                onChange={(e) => setSingleLyrics(e.target.value)}
                className="w-full rounded-xl border border-violet-500/25 bg-[#0D0D12] p-3.5 text-xs leading-relaxed text-zinc-100 focus:border-emerald-400/60 focus:outline-none"
              />
            </div>
          )}

          {/* Main Generate Single Track CTA */}
          <button
            type="button"
            disabled={isBusy || !storyText.trim()}
            onClick={() =>
              onGenerateSingleStory({
                title: title.trim(),
                storyText: storyText.trim(),
                storyTone,
                storyArrangement,
                storyFidelity,
                lyrics: singleLyrics.trim(),
                genres,
                instruments,
                voice,
                negativePrompt,
              })
            }
            className="flex w-full items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-violet-600 via-fuchsia-500 to-amber-500 px-6 py-4 text-base font-bold text-white shadow-xl shadow-violet-600/25 transition-all hover:brightness-110 active:scale-[0.99] disabled:opacity-50"
          >
            {isBusy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Sparkles className="h-5 w-5" />}
            <span>
              {singleLyrics.trim()
                ? '📖 Gravar Música com a Letra Escolhida'
                : '📖 Criar História Cantada (Faixa Completa)'}
            </span>
          </button>
        </div>
      )}

      {/* SAGA / CHAPTERS MODE FLOW */}
      {storyMode === 'saga' && (
        <div className="space-y-4">
          <button
            type="button"
            disabled={planningSaga || !storyText.trim()}
            onClick={handlePlanSaga}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border border-violet-400/40 bg-violet-500/15 px-5 py-3.5 text-sm font-bold text-violet-100 hover:bg-violet-500/25 transition-all disabled:opacity-45"
          >
            {planningSaga ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Layers className="h-4 w-4 text-violet-300" />
            )}
            <span>
              {sagaPlan
                ? `Replanejar Roteiro (${chapterCount} Capítulos)`
                : `1. Planejar Roteiro e Letras da Saga (${chapterCount} Capítulos)`}
            </span>
          </button>

          {sagaPlan && (
            <div className="space-y-3 rounded-2xl border border-violet-500/30 bg-[#141222] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-violet-300">
                    Roteiro Musical Pronto
                  </span>
                  <h3 className="font-display text-lg font-bold text-white">{sagaPlan.sagaTitle}</h3>
                </div>
                <span className="rounded-full bg-amber-500/15 border border-amber-500/30 px-2.5 py-1 text-[11px] font-semibold text-amber-200">
                  Voz e Arranjo Travados nos {sagaPlan.chapters.length} Capítulos
                </span>
              </div>

              <div className="space-y-3">
                {sagaPlan.chapters.map((ch, idx) => (
                  <div
                    key={ch.chapterNumber}
                    className="rounded-xl border border-white/[0.08] bg-[#0D0D12] p-3.5 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <input
                        type="text"
                        value={ch.title}
                        onChange={(e) => updateChapter(idx, { title: e.target.value })}
                        className="flex-1 bg-transparent text-sm font-bold text-white focus:outline-none border-b border-transparent focus:border-violet-400"
                      />
                      <span className="rounded-md bg-violet-500/15 px-2 py-0.5 text-[10px] font-semibold text-violet-300">
                        {ch.emotionalArc}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-400">{ch.summary}</p>
                    <textarea
                      rows={4}
                      value={ch.lyrics}
                      onChange={(e) => updateChapter(idx, { lyrics: e.target.value })}
                      className="w-full rounded-lg border border-white/[0.06] bg-[#16161F] p-2.5 text-[11px] leading-relaxed text-zinc-300 focus:border-violet-400/50 focus:outline-none"
                    />
                  </div>
                ))}
              </div>

              <button
                type="button"
                disabled={isBusy}
                onClick={() =>
                  onGenerateSaga({
                    sagaTitle: title.trim() || sagaPlan.sagaTitle,
                    storyText: storyText.trim(),
                    storyTone,
                    storyArrangement,
                    genres: sagaPlan.musicalDna.genres.length ? sagaPlan.musicalDna.genres : genres,
                    instruments: sagaPlan.musicalDna.instruments.length
                      ? sagaPlan.musicalDna.instruments
                      : instruments,
                    voice,
                    negativePrompt,
                    chapters: sagaPlan.chapters,
                  })
                }
                className="flex w-full items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-violet-600 via-rose-500 to-amber-500 px-6 py-4 text-base font-bold text-white shadow-xl shadow-violet-600/25 hover:brightness-110 disabled:opacity-50"
              >
                {isBusy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Sparkles className="h-5 w-5" />}
                <span>2. Gerar Saga Completa ({sagaPlan.chapters.length} Músicas Conectadas)</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
