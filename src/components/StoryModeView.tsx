import React, { useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  Layers,
  Loader2,
  Music,
  SlidersHorizontal,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { STORY_TEMPLATES, STORY_TONES } from '../data/presets';
import { DEFAULT_VOICE_CONFIG } from '../data/voices';
import { musicEngineService } from '../services/musicEngineService';
import { SagaChapterPlan, SagaPlanResponse, VoiceConfig } from '../types/music';
import { GenreSelector } from './GenreSelector';
import { InstrumentBank } from './InstrumentBank';
import { VoiceBank } from './VoiceBank';

interface StoryModeViewProps {
  onGenerateSingleStory: (payload: {
    title: string;
    storyText: string;
    storyTone: string;
    storyArrangement: 'cinematic' | 'intimate' | 'groove';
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
}

export const StoryModeView: React.FC<StoryModeViewProps> = ({
  onGenerateSingleStory,
  onGenerateSaga,
  isBusy,
}) => {
  const [storyMode, setStoryMode] = useState<'single' | 'saga'>('single');
  const [title, setTitle] = useState('');
  const [storyText, setStoryText] = useState('');
  const [storyTone, setStoryTone] = useState(STORY_TONES[0].id);
  const [storyArrangement, setStoryArrangement] = useState<'cinematic' | 'intimate' | 'groove'>('cinematic');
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

  const applyTemplate = (tpl: (typeof STORY_TEMPLATES)[number]) => {
    setTitle(tpl.label);
    setStoryText(tpl.story);
    setStoryTone(tpl.tone);
    setGenres(tpl.genres);
    setInstruments(tpl.instruments);
    setSingleLyrics('');
    setSagaPlan(null);
  };

  const handleAdaptSingleLyrics = async () => {
    if (!storyText.trim()) return;
    setAdaptingLyrics(true);
    try {
      const res = await musicEngineService.generateLyrics({
        prompt: storyText,
        genres,
        instruments,
        voice,
        isStory: true,
        storyTone,
      });
      if (!title.trim()) setTitle(res.title);
      setSingleLyrics(res.lyrics);
    } finally {
      setAdaptingLyrics(false);
    }
  };

  const handlePlanSaga = async () => {
    if (!storyText.trim()) return;
    setPlanningSaga(true);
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
    } finally {
      setPlanningSaga(false);
    }
  };

  const updateChapter = (idx: number, patch: Partial<SagaChapterPlan>) => {
    if (!sagaPlan) return;
    const nextChapters = sagaPlan.chapters.map((ch, i) => (i === idx ? { ...ch, ...patch } : ch));
    setSagaPlan({ ...sagaPlan, chapters: nextChapters });
  };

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
              ? 'Conte uma história real, memória de família, conto infantil ou aventura. O StudioWave transforma seu enredo em uma música narrativa completa preservando personagens, viradas e emoção.'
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

      {/* Main Story Input */}
      <div className="rounded-2xl border border-white/[0.08] bg-[#16161F] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="text-sm font-semibold text-white">
            Qual história você quer transformar em música?
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={storyMode === 'saga' ? 'Nome da Saga (opcional)' : 'Título da História (opcional)'}
            className="w-full sm:w-64 rounded-xl border border-white/[0.08] bg-[#0D0D12] px-3 py-1.5 text-xs text-white placeholder-zinc-500 focus:border-violet-500/50 focus:outline-none"
          />
        </div>

        <textarea
          rows={5}
          value={storyText}
          onChange={(e) => setStoryText(e.target.value)}
          placeholder="Escreva ou cole aqui a história com personagens, lugares, acontecimentos e o final desejado... Quanto mais detalhes emocionais você contar, mais arrepiante ficará a música!"
          className="w-full rounded-xl border border-white/[0.08] bg-[#0D0D12] p-3.5 text-sm leading-relaxed text-white placeholder-zinc-500 focus:border-violet-500/50 focus:outline-none"
        />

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

      {/* SINGLE STORY MODE FLOW */}
      {storyMode === 'single' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              disabled={adaptingLyrics || !storyText.trim()}
              onClick={handleAdaptSingleLyrics}
              className="inline-flex items-center gap-1.5 rounded-xl border border-violet-500/35 bg-violet-500/15 px-3.5 py-2 text-xs font-semibold text-violet-200 hover:bg-violet-500/25 disabled:opacity-40"
            >
              {adaptingLyrics ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Wand2 className="h-3.5 w-3.5" />
              )}
              Pré-visualizar Letra Narrativa (Opcional)
            </button>
            <span className="text-[11px] text-zinc-500">
              Ou gere direto: a IA adapta a letra e compõe o áudio automaticamente.
            </span>
          </div>

          {singleLyrics && (
            <textarea
              rows={7}
              value={singleLyrics}
              onChange={(e) => setSingleLyrics(e.target.value)}
              className="w-full rounded-2xl border border-violet-500/30 bg-[#0D0D12] p-3.5 text-xs leading-relaxed text-zinc-200 focus:border-violet-400 focus:outline-none"
            />
          )}

          <button
            type="button"
            disabled={isBusy || !storyText.trim()}
            onClick={() =>
              onGenerateSingleStory({
                title: title.trim(),
                storyText: storyText.trim(),
                storyTone,
                storyArrangement,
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
            <span>📖 Criar História Cantada (Faixa Completa)</span>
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
