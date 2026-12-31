import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Compass,
  Download,
  Library,
  Settings,
  Sliders,
  SlidersHorizontal,
  Sparkles,
  Wand2,
  Zap,
} from 'lucide-react';
import { AutoModeView } from './components/AutoModeView';
import { CustomFormState, CustomModeView } from './components/CustomModeView';
import { DurationTimerBar } from './components/DurationTimerBar';
import { DurationTimerButton, formatTimerSeconds } from './components/DurationTimerButton';
import { ExploreStylesView } from './components/ExploreStylesView';
import { ExtendEditModal } from './components/ExtendEditModal';
import { FooterPlayer } from './components/FooterPlayer';
import { HarmonizeStudioView } from './components/HarmonizeStudioView';
import { InstallAppModal } from './components/InstallAppModal';
import { LibraryFeed } from './components/LibraryFeed';
import { SettingsModal } from './components/SettingsModal';
import { Sidebar } from './components/Sidebar';
import { StoryModeView } from './components/StoryModeView';
import { StyleFusionRecipe } from './data/genres';
import { DEFAULT_VOICE_CONFIG } from './data/voices';
import { useAudioPlayer } from './hooks/useAudioPlayer';
import { usePwaInstall } from './hooks/usePwaInstall';
import { musicEngineService } from './services/musicEngineService';
import {
  AudioFormat,
  AutoSongConcept,
  CreationTab,
  GenerationJob,
  HarmonizeProfile,
  NavSection,
  PublicSettings,
  SagaChapterPlan,
  StoryFidelityMode,
  Track,
  VoiceConfig,
} from './types/music';

export default function App() {
  const [activeNav, setActiveNav] = useState<NavSection>('create');
  const [creationTab, setCreationTab] = useState<CreationTab>('auto');
  const [libraryFilter, setLibraryFilter] = useState<'all' | 'favorites' | 'stories'>('all');

  const [settings, setSettings] = useState<PublicSettings | null>(null);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [jobs, setJobs] = useState<GenerationJob[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [installOpen, setInstallOpen] = useState(false);
  const [maxDurationSec, setMaxDurationSec] = useState<number>(300); // Hard cap: max 5:00 (300s)
  const [enforcePlayerCap, setEnforcePlayerCap] = useState<boolean>(true);
  const [harmonizeTrackId, setHarmonizeTrackId] = useState<string | null>(null);
  const [extendTarget, setExtendTarget] = useState<{ track: Track; action: 'extend' | 'edit' } | null>(null);
  const [toast, setToast] = useState<{ text: string; tone?: 'amber' | 'emerald' | 'rose' } | null>(null);

  const pwa = usePwaInstall();

  const showToast = useCallback((text: string, tone: 'amber' | 'emerald' | 'rose' = 'amber') => {
    setToast({ text, tone });
    setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 4200);
  }, []);

  // Support PWA shortcut URLs (?tab=story / ?tab=auto) AND 1-Click Colab Auto-Connect (?colab=https://...)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tab = params.get('tab');
    const autoColab = params.get('colab');

    if (tab === 'story') {
      setActiveNav('story');
      setCreationTab('story');
      setLibraryFilter('stories');
    } else if (tab === 'auto') {
      setActiveNav('create');
      setCreationTab('auto');
    }

    if (autoColab && autoColab.startsWith('http')) {
      const cleanUrl = autoColab.trim().replace(/\/+$/, '');
      musicEngineService
        .updateSettings({ provider: 'colab-gpu', colabUrl: cleanUrl })
        .then(async (updated) => {
          setSettings(updated);
          const check = await musicEngineService.testColabUrl(cleanUrl).catch(() => null);
          showToast(
            check?.ok
              ? `✅ ${check.gpu || 'GPU do Colab'} conectada automaticamente! Pronto para criar.`
              : '✅ Link do Colab salvo automaticamente!',
            'emerald'
          );
        })
        .catch((err) => {
          showToast(`Erro ao auto-conectar Colab: ${(err as Error).message}`, 'rose');
        })
        .finally(() => {
          const cleanPath = window.location.pathname;
          window.history.replaceState({}, '', cleanPath);
        });
    }
  }, [showToast]);

  const [customForm, setCustomForm] = useState<CustomFormState>({
    title: '',
    prompt: '',
    lyrics: '',
    genres: ['Sertanejo Universitário', 'Acústico/Unplugged'],
    instruments: ['Violão de Aço', 'Acordeon/Sanfona', 'Baixo Elétrico', 'Bateria Acústica'],
    voice: { ...DEFAULT_VOICE_CONFIG },
    instrumentalOnly: false,
    negativePrompt: 'sem autotune excessivo, sem voz metálica',
  });

  const player = useAudioPlayer(tracks, enforcePlayerCap ? maxDurationSec : 600);

  const refreshData = useCallback(async () => {
    try {
      const [s, t, j] = await Promise.all([
        musicEngineService.getSettings(),
        musicEngineService.getTracks(),
        musicEngineService.getJobs(),
      ]);
      setSettings(s);
      setTracks(t);
      setJobs(j);
    } catch (err) {
      console.error('Erro ao conectar ao servidor StudioWave:', err);
    }
  }, []);

  useEffect(() => {
    void refreshData();
  }, [refreshData]);

  const jobsRef = useRef<GenerationJob[]>(jobs);
  jobsRef.current = jobs;
  const hasActiveJobs = jobs.some((j) => j.status !== 'completed' && j.status !== 'failed');

  // Poll active background jobs every 1.4s without tearing down the interval on each tick
  useEffect(() => {
    if (!hasActiveJobs) return;

    const timer = setInterval(async () => {
      try {
        const freshJobs = await musicEngineService.getJobs();
        const prevJobs = jobsRef.current;
        const newlyFinished = freshJobs.filter((fj) => {
          const old = prevJobs.find((oj) => oj.id === fj.id);
          return old && old.status !== 'completed' && fj.status === 'completed';
        });
        setJobs(freshJobs);
        if (newlyFinished.length > 0) {
          const freshTracks = await musicEngineService.getTracks();
          setTracks(freshTracks);
          const finishedTrack = newlyFinished[0].track;
          if (finishedTrack) {
            showToast(`"${finishedTrack.title}" está pronta na sua biblioteca!`, 'emerald');
          }
        }
      } catch {
        // transient network ignore
      }
    }, 1400);

    return () => clearInterval(timer);
  }, [hasActiveJobs, showToast]);

  const handleSelectNav = (nav: NavSection) => {
    setActiveNav(nav);
    if (nav === 'story') {
      setCreationTab('story');
      setLibraryFilter('stories');
    } else if (nav === 'harmonize') {
      setCreationTab('harmonize');
      setLibraryFilter('all');
    } else if (nav === 'create') {
      if (creationTab === 'story' || creationTab === 'harmonize') setCreationTab('auto');
      setLibraryFilter('all');
    } else if (nav === 'favorites') {
      setLibraryFilter('favorites');
    } else if (nav === 'library') {
      setLibraryFilter('all');
    }
  };

  const handleOpenHarmonizeTrack = (track: Track) => {
    setHarmonizeTrackId(track.id);
    setActiveNav('harmonize');
    setCreationTab('harmonize');
    showToast(`"${track.title}" carregada no estúdio Harmonizar & Consertar!`, 'emerald');
  };

  const handleStartHarmonize = async (params: {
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
  }) => {
    setIsSubmitting(true);
    try {
      const job = await musicEngineService.runHarmonizeTrack(params);
      setJobs((prev) => [job, ...prev]);
      showToast(
        params.mode === 'master-only'
          ? 'Masterização profissional (-14 LUFS) iniciada!'
          : `Harmonização profissional (${params.bpm} BPM • ${params.musicalKey}) iniciada!`,
        'emerald'
      );
    } catch (err) {
      showToast((err as Error).message, 'rose');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreateAuto = async (opts: {
    language: string;
    moodHint: string;
    concept?: AutoSongConcept;
  }) => {
    setIsSubmitting(true);
    try {
      const job = opts.concept
        ? await musicEngineService.startGeneration({
            mode: 'custom',
            title: opts.concept.title,
            prompt: opts.concept.description,
            lyrics: opts.concept.lyrics,
            genres: opts.concept.genres,
            instruments: opts.concept.instruments,
            voice: opts.concept.voice,
            negativePrompt: opts.concept.negativePrompt,
            durationHint: maxDurationSec,
          })
        : await musicEngineService.startGeneration({
            mode: 'auto',
            prompt: opts.moodHint || undefined,
            voice: { language: opts.language },
            durationHint: maxDurationSec,
          });
      setJobs((prev) => [job, ...prev]);
      showToast('Produção automática iniciada! Acompanhe no painel direito.', 'amber');
    } catch (err) {
      showToast((err as Error).message, 'rose');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSendConceptToCustom = (concept: AutoSongConcept) => {
    setCustomForm({
      title: concept.title,
      prompt: concept.description,
      lyrics: concept.lyrics,
      genres: concept.genres,
      instruments: concept.instruments,
      voice: concept.voice,
      instrumentalOnly: false,
      negativePrompt: concept.negativePrompt,
    });
    setActiveNav('create');
    setCreationTab('custom');
    showToast('Ideia carregada no Modo Personalizado!', 'amber');
  };

  const handleGenerateCustom = async () => {
    setIsSubmitting(true);
    try {
      const job = await musicEngineService.startGeneration({
        mode: 'custom',
        title: customForm.title.trim() || undefined,
        prompt: customForm.prompt.trim() || undefined,
        lyrics: customForm.instrumentalOnly ? undefined : customForm.lyrics.trim() || undefined,
        genres: customForm.genres,
        instruments: customForm.instruments,
        voice: customForm.voice,
        instrumentalOnly: customForm.instrumentalOnly,
        negativePrompt: customForm.negativePrompt.trim() || undefined,
        durationHint: maxDurationSec,
      });
      setJobs((prev) => [job, ...prev]);
      showToast('Sua música entrou em produção no estúdio!', 'amber');
    } catch (err) {
      showToast((err as Error).message, 'rose');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGenerateSingleStory = async (payload: {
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
  }) => {
    setIsSubmitting(true);
    try {
      const job = await musicEngineService.startGeneration({
        mode: 'story',
        storyMode: 'single',
        title: payload.title || undefined,
        storyText: payload.storyText,
        storyTone: payload.storyTone,
        storyArrangement: payload.storyArrangement,
        storyFidelity: payload.storyFidelity,
        lyrics: payload.lyrics || undefined,
        genres: payload.genres,
        instruments: payload.instruments,
        voice: payload.voice,
        negativePrompt: payload.negativePrompt,
        durationHint: maxDurationSec,
      });
      setJobs((prev) => [job, ...prev]);
      showToast('Sua História Cantada entrou em produção!', 'amber');
    } catch (err) {
      showToast((err as Error).message, 'rose');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGenerateSaga = async (payload: {
    sagaTitle: string;
    storyText: string;
    storyTone: string;
    storyArrangement: 'cinematic' | 'intimate' | 'groove';
    genres: string[];
    instruments: string[];
    voice: VoiceConfig;
    negativePrompt: string;
    chapters: SagaChapterPlan[];
  }) => {
    setIsSubmitting(true);
    try {
      const res = await musicEngineService.startStorySaga({
        ...payload,
        durationHint: maxDurationSec,
      });
      setJobs((prev) => [...res.jobs, ...prev]);
      showToast(`Saga "${payload.sagaTitle}" (${res.jobs.length} capítulos) iniciada!`, 'emerald');
    } catch (err) {
      showToast((err as Error).message, 'rose');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleApplyExploreRecipe = (recipe: StyleFusionRecipe) => {
    setCustomForm((prev) => ({
      ...prev,
      title: '',
      prompt: recipe.promptExample,
      genres: recipe.genres,
      instruments: recipe.instruments,
      voice: {
        ...prev.voice,
        formation: recipe.voiceFormation,
        timbre: recipe.voiceTimbre,
        emotion: recipe.emotion,
      },
      instrumentalOnly: false,
    }));
    setActiveNav('create');
    setCreationTab('custom');
    showToast(`Estilo "${recipe.name}" carregado no editor!`, 'amber');
  };

  const handleGenerateRecipeNow = async (recipe: StyleFusionRecipe) => {
    setIsSubmitting(true);
    try {
      const job = await musicEngineService.startGeneration({
        mode: 'custom',
        prompt: recipe.promptExample,
        genres: recipe.genres,
        instruments: recipe.instruments,
        voice: {
          ...DEFAULT_VOICE_CONFIG,
          formation: recipe.voiceFormation,
          timbre: recipe.voiceTimbre,
          emotion: recipe.emotion,
        },
        durationHint: maxDurationSec,
      });
      setJobs((prev) => [job, ...prev]);
      showToast(`Gerando música no estilo "${recipe.name}"...`, 'amber');
    } catch (err) {
      showToast((err as Error).message, 'rose');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleFavorite = async (track: Track) => {
    try {
      const updated = await musicEngineService.toggleFavorite(track.id, !track.favorite);
      setTracks((prev) => prev.map((t) => (t.id === track.id ? updated : t)));
    } catch (err) {
      showToast(`Erro ao favoritar: ${(err as Error).message}`, 'rose');
    }
  };

  const handleDeleteTrack = async (track: Track) => {
    try {
      await musicEngineService.deleteTrack(track.id);
      setTracks((prev) => prev.filter((t) => t.id !== track.id));
      showToast(`"${track.title}" removida da biblioteca.`, 'amber');
    } catch (err) {
      showToast(`Erro ao excluir faixa: ${(err as Error).message}`, 'rose');
    }
  };

  const handleDownload = async (track: Track, format: AudioFormat) => {
    try {
      showToast(`Preparando download ${format.toUpperCase()} de "${track.title}"...`, 'amber');
      await musicEngineService.downloadTrack(track, format);
    } catch (err) {
      showToast(`Erro no download: ${(err as Error).message}`, 'rose');
    }
  };

  const handleExtendOrEdit = async (
    trackId: string,
    payload: { action: 'extend' | 'edit'; instruction: string; extraLyrics?: string }
  ) => {
    try {
      const job = await musicEngineService.extendOrEditTrack(trackId, payload);
      setJobs((prev) => [job, ...prev]);
      showToast(
        payload.action === 'extend'
          ? 'Estendendo faixa mantendo a mesma voz e arranjo...'
          : 'Aplicando edição no trecho selecionado...',
        'amber'
      );
    } catch (err) {
      showToast(`Erro ao processar faixa: ${(err as Error).message}`, 'rose');
    }
  };

  const handleSyncLyricsAI = async (track: Track) => {
    try {
      const updated = await musicEngineService.syncLyricsWithAI(track.id);
      setTracks((prev) => prev.map((t) => (t.id === track.id ? updated : t)));
      showToast(
        updated.lyricsSyncSource === 'ai-transcribed'
          ? 'Letra sincronizada com precisão cirúrgica via IA!'
          : 'Sincronia atualizada (adicione chave Gemini para transcrição IA exata).',
        'emerald'
      );
    } catch (err) {
      showToast((err as Error).message, 'rose');
    }
  };

  const isFullLibraryView = activeNav === 'library' || activeNav === 'favorites';
  const favoritesCount = tracks.filter((t) => t.favorite).length;
  const storiesCount = tracks.filter((t) => t.isStory).length;
  const providerCharCeiling =
    settings?.effectiveProvider === 'colab-gpu'
      ? 4600
      : settings?.effectiveProvider === 'gemini'
      ? 2400
      : 900;

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#0D0D12] text-[#F5F5F7]">
      {/* Toast Notification */}
      {toast && (
        <div className="fixed top-4 right-4 z-50 animate-in fade-in slide-in-from-top-2">
          <div
            className={`rounded-2xl border px-4 py-3 text-xs font-semibold shadow-2xl backdrop-blur-xl ${
              toast.tone === 'emerald'
                ? 'border-emerald-500/40 bg-emerald-950/90 text-emerald-100'
                : toast.tone === 'rose'
                ? 'border-rose-500/40 bg-rose-950/90 text-rose-100'
                : 'border-amber-500/40 bg-[#1B1822]/95 text-amber-100'
            }`}
          >
            {toast.text}
          </div>
        </div>
      )}

      {/* Mobile Top App Header (< md) */}
      <div className="flex md:hidden items-center justify-between border-b border-white/[0.08] bg-[#101017] px-3.5 py-2.5 shrink-0">
        <div className="flex items-center gap-2.5">
          <img
            src="/icons/icon-192.png"
            alt="StudioWave AI"
            className="h-8 w-8 rounded-xl border border-amber-500/30"
          />
          <div>
            <div className="font-display text-sm font-bold text-white leading-tight">
              StudioWave <span className="text-amber-400">AI</span>
            </div>
            <div className="text-[10px] text-emerald-300 font-medium">
              {settings?.effectiveProvider === 'colab-gpu'
                ? 'Colab GPU • ACE-Step 1.5'
                : settings?.effectiveProvider === 'heartmula'
                ? 'HeartMuLa Oficial (MP3)'
                : settings?.effectiveProvider === 'heartmula-v2'
                ? 'HeartMuLa Servidor 2 (WAV)'
                : settings?.effectiveProvider === 'gemini'
                ? settings.lyriaModel
                : 'Modo Demo'}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <DurationTimerButton
            maxDurationSec={maxDurationSec}
            onChange={(sec) => {
              const clamped = Math.max(30, Math.min(600, sec));
              setMaxDurationSec(clamped);
              showToast(`Temporizador ajustado: música de no máximo ${formatTimerSeconds(clamped)}.`, 'amber');
            }}
            enforcePlayerCap={enforcePlayerCap}
            onToggleEnforceCap={setEnforcePlayerCap}
          />
          <button
            type="button"
            onClick={() => setInstallOpen(true)}
            className="inline-flex items-center gap-1 rounded-xl border border-violet-500/35 bg-violet-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-violet-200"
          >
            <Download className="h-3.5 w-3.5" />
            App
          </button>
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="rounded-xl border border-white/10 bg-white/[0.05] p-2 text-zinc-300"
            title="Configurações"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* 3-Column Studio Shell (pb-32 on mobile for mini-player + tab bar; pb-20 on desktop for player) */}
      <div className="flex flex-1 min-h-0 overflow-hidden pb-32 md:pb-20">
        {/* Column 1: Left Sidebar (Desktop) */}
        <Sidebar
          activeNav={activeNav}
          onSelectNav={handleSelectNav}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenInstallApp={() => setInstallOpen(true)}
          isAppInstalled={pwa.isInstalled}
          settings={settings}
          tracksCount={tracks.length}
          favoritesCount={favoritesCount}
          storiesCount={storiesCount}
        />

        {/* Column 2: Center Creation / Explore Panel */}
        {!isFullLibraryView && (
          <main className="flex-1 min-w-0 flex flex-col overflow-hidden">
            {/* Top Bar with Mode Tabs */}
            <header className="flex flex-wrap items-center justify-between gap-2.5 border-b border-white/[0.07] bg-[#0F0F16]/90 px-5 py-3 backdrop-blur-md">
              {activeNav === 'explore' ? (
                <div className="text-sm font-bold text-white">Explorar Estilos Musicais</div>
              ) : (
                <div className="inline-flex rounded-2xl border border-white/[0.08] bg-[#16161F] p-1">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveNav('create');
                      setCreationTab('auto');
                    }}
                    className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-all ${
                      creationTab === 'auto'
                        ? 'bg-gradient-to-r from-amber-500 to-rose-500 text-[#0D0D12] shadow-md shadow-amber-500/20'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Modo Automático
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveNav('create');
                      setCreationTab('custom');
                    }}
                    className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-all ${
                      creationTab === 'custom'
                        ? 'bg-gradient-to-r from-amber-500 to-rose-500 text-[#0D0D12] shadow-md shadow-amber-500/20'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" />
                    Modo Personalizado
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveNav('story');
                      setCreationTab('story');
                    }}
                    className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-all ${
                      creationTab === 'story'
                        ? 'bg-gradient-to-r from-violet-600 to-amber-500 text-white shadow-md shadow-violet-500/25'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    História Cantada
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveNav('harmonize');
                      setCreationTab('harmonize');
                    }}
                    className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-all ${
                      creationTab === 'harmonize'
                        ? 'bg-gradient-to-r from-emerald-500 to-teal-400 text-[#0D0D12] shadow-md shadow-emerald-500/25'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    <Sliders className="h-3.5 w-3.5" />
                    Harmonizar
                  </button>
                </div>
              )}

              {/* Right Controls: 5-Min Max Timer + Engine Mode Pill */}
              <div className="flex items-center gap-2">
                <DurationTimerButton
                  maxDurationSec={maxDurationSec}
                  onChange={(sec) => {
                    const clamped = Math.max(30, Math.min(600, sec));
                    setMaxDurationSec(clamped);
                    showToast(`Temporizador ajustado: música de no máximo ${formatTimerSeconds(clamped)}.`, 'amber');
                  }}
                  enforcePlayerCap={enforcePlayerCap}
                  onToggleEnforceCap={setEnforcePlayerCap}
                />
                <button
                  type="button"
                  onClick={() => setSettingsOpen(true)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-semibold transition-all whitespace-nowrap ${
                    settings && settings.effectiveProvider !== 'demo'
                      ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/15'
                      : 'border-amber-500/35 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20'
                  }`}
                >
                  <Zap className="h-3.5 w-3.5 shrink-0" />
                  {settings && settings.effectiveProvider !== 'demo'
                    ? `Motor: ${
                        settings.effectiveProvider === 'colab-gpu'
                          ? 'Colab GPU (ACE-Step 1.5)'
                          : settings.effectiveProvider === 'heartmula'
                          ? 'HeartMuLa Oficial'
                          : settings.effectiveProvider === 'heartmula-v2'
                          ? 'HeartMuLa WAV'
                          : settings.effectiveProvider === 'gemini'
                          ? settings.lyriaModel
                          : settings.effectiveProvider
                      }`
                    : 'Modo Demo • Trocar Motor'}
                </button>
              </div>
            </header>

            {/* Scrollable Creation Workspace */}
            <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 sm:py-5 pb-28">
              <div className="mx-auto max-w-3xl space-y-4">
                {/* Always-Visible 5-Minute Max Timer & Auto Lyric Trimmer Bar */}
                {activeNav !== 'explore' && (
                  <DurationTimerBar
                    maxDurationSec={maxDurationSec}
                    onChangeDuration={(sec) => {
                      const clamped = Math.max(30, Math.min(600, sec));
                      setMaxDurationSec(clamped);
                    }}
                    enforcePlayerCap={enforcePlayerCap}
                    onToggleEnforceCap={setEnforcePlayerCap}
                    activeLyricsText={creationTab === 'custom' && !customForm.instrumentalOnly ? customForm.lyrics : ''}
                    maxCharCeiling={providerCharCeiling}
                    onApplyTrimNow={
                      creationTab === 'custom'
                        ? (trimmed) => {
                            setCustomForm((prev) => ({ ...prev, lyrics: trimmed }));
                            showToast(
                              `Excesso barrado! Letra ajustada com segurança para caber em ${formatTimerSeconds(maxDurationSec)}.`,
                              'emerald'
                            );
                          }
                        : undefined
                    }
                  />
                )}

                {activeNav === 'explore' ? (
                  <ExploreStylesView
                    onApplyRecipe={handleApplyExploreRecipe}
                    onGenerateRecipeNow={handleGenerateRecipeNow}
                  />
                ) : creationTab === 'auto' ? (
                  <AutoModeView
                    onCreateAuto={handleCreateAuto}
                    onSendToCustom={handleSendConceptToCustom}
                    isBusy={isSubmitting}
                  />
                ) : creationTab === 'custom' ? (
                  <CustomModeView
                    form={customForm}
                    onChange={setCustomForm}
                    onGenerate={handleGenerateCustom}
                    isBusy={isSubmitting}
                  />
                ) : creationTab === 'harmonize' ? (
                  <HarmonizeStudioView
                    tracks={tracks}
                    initialTrackId={harmonizeTrackId}
                    currentTrack={player.currentTrack}
                    isPlaying={player.isPlaying}
                    onPlayTrack={player.playTrack}
                    onTrackUploaded={(uploaded) => {
                      setTracks((prev) => [uploaded, ...prev]);
                      showToast(`"${uploaded.title}" importada e pronta para harmonizar!`, 'emerald');
                    }}
                    onStartHarmonize={handleStartHarmonize}
                    isBusy={isSubmitting}
                    maxDurationSec={maxDurationSec}
                  />
                ) : (
                  <StoryModeView
                    onGenerateSingleStory={handleGenerateSingleStory}
                    onGenerateSaga={handleGenerateSaga}
                    isBusy={isSubmitting}
                    maxDurationSec={maxDurationSec}
                  />
                )}
              </div>
            </div>
          </main>
        )}

        {/* Column 3: Right Feed / Library Panel */}
        <LibraryFeed
          tracks={tracks}
          activeJobs={jobs}
          currentTrack={player.currentTrack}
          isPlaying={player.isPlaying}
          filterMode={libraryFilter}
          onFilterModeChange={setLibraryFilter}
          onPlayTrack={player.playTrack}
          onToggleFavorite={handleToggleFavorite}
          onDownload={handleDownload}
          onOpenExtendEdit={(track, action) => setExtendTarget({ track, action })}
          onOpenHarmonize={handleOpenHarmonizeTrack}
          onSyncLyricsAI={handleSyncLyricsAI}
          onDeleteTrack={handleDeleteTrack}
          expanded={isFullLibraryView}
        />
      </div>

      {/* Fixed Bottom Global Player */}
      <FooterPlayer
        track={player.currentTrack}
        isPlaying={player.isPlaying}
        currentTime={player.currentTime}
        duration={player.duration}
        volume={player.volume}
        isMuted={player.isMuted}
        onTogglePlay={player.togglePlay}
        onSeek={player.seek}
        onVolumeChange={player.setVolume}
        onToggleMute={player.toggleMute}
        onNext={player.playNext}
        onPrev={player.playPrev}
        onToggleFavorite={handleToggleFavorite}
        onDownload={handleDownload}
        onSyncLyricsAI={handleSyncLyricsAI}
      />

      {/* Mobile Bottom App Tab Bar (< md) */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 flex md:hidden h-16 items-center justify-around border-t border-white/[0.09] bg-[#0D0D14]/98 backdrop-blur-xl px-1">
        {(
          [
            { id: 'create' as const, label: 'Criar', icon: <Wand2 className="h-4 w-4" /> },
            { id: 'story' as const, label: 'Histórias', icon: <BookOpen className="h-4 w-4" /> },
            { id: 'harmonize' as const, label: 'Harmonizar', icon: <Sliders className="h-4 w-4" /> },
            {
              id: 'library' as const,
              label: 'Biblioteca',
              icon: <Library className="h-4 w-4" />,
              badge: tracks.length || undefined,
            },
            { id: 'explore' as const, label: 'Estilos', icon: <Compass className="h-4 w-4" /> },
          ] as const
        ).map((tab) => {
          const active = activeNav === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleSelectNav(tab.id)}
              className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl px-2.5 py-1.5 text-[10px] font-semibold transition-colors ${
                active
                  ? tab.id === 'story'
                    ? 'text-violet-300'
                    : tab.id === 'harmonize'
                    ? 'text-emerald-300'
                    : 'text-amber-400'
                  : 'text-zinc-500'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
              {'badge' in tab && tab.badge !== undefined && (
                <span className="absolute right-1 top-0.5 rounded-full bg-amber-500 px-1 text-[9px] font-bold text-[#0D0D12]">
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Modals */}
      <InstallAppModal
        open={installOpen}
        onClose={() => setInstallOpen(false)}
        canInstallNative={pwa.canInstallNative}
        isInstalled={pwa.isInstalled}
        onTriggerNativeInstall={pwa.promptInstall}
      />

      <SettingsModal
        open={settingsOpen}
        settings={settings}
        onClose={() => setSettingsOpen(false)}
        onSaved={(updated) => {
          setSettings(updated);
          showToast(
            updated.effectiveProvider !== 'demo'
              ? `Motor ${updated.effectiveProvider === 'gemini' ? updated.lyriaModel : updated.effectiveProvider} ativado com sucesso!`
              : 'Configurações salvas (Modo Demonstração ativo).',
            'emerald'
          );
        }}
      />

      <ExtendEditModal
        track={extendTarget?.track || null}
        initialAction={extendTarget?.action || 'extend'}
        onClose={() => setExtendTarget(null)}
        onSubmit={handleExtendOrEdit}
      />
    </div>
  );
}
