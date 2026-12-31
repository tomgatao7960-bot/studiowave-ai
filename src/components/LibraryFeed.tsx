import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Download,
  Heart,
  Loader2,
  Music2,
  Pause,
  Play,
  PlusCircle,
  Search,
  Sliders,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';
import { AudioFormat, GenerationJob, Track } from '../types/music';

interface LibraryFeedProps {
  tracks: Track[];
  activeJobs: GenerationJob[];
  currentTrack: Track | null;
  isPlaying: boolean;
  filterMode: 'all' | 'favorites' | 'stories';
  onFilterModeChange: (mode: 'all' | 'favorites' | 'stories') => void;
  onPlayTrack: (track: Track) => void;
  onToggleFavorite: (track: Track) => void;
  onDownload: (track: Track, format: AudioFormat) => void;
  onOpenExtendEdit: (track: Track, defaultAction: 'extend' | 'edit') => void;
  onOpenHarmonize: (track: Track) => void;
  onSyncLyricsAI: (track: Track) => Promise<void>;
  onDeleteTrack: (track: Track) => void;
  expanded?: boolean;
}

function formatDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec || 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, '0')}`;
}

export const LibraryFeed: React.FC<LibraryFeedProps> = ({
  tracks,
  activeJobs,
  currentTrack,
  isPlaying,
  filterMode,
  onFilterModeChange,
  onPlayTrack,
  onToggleFavorite,
  onDownload,
  onOpenExtendEdit,
  onOpenHarmonize,
  onSyncLyricsAI,
  onDeleteTrack,
  expanded,
}) => {
  const [search, setSearch] = useState('');
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [openDlId, setOpenDlId] = useState<string | null>(null);

  // Close download dropdown when clicking outside or pressing Escape
  useEffect(() => {
    if (!openDlId) return;
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target?.closest('[data-dl-menu="true"]')) {
        setOpenDlId(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenDlId(null);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [openDlId]);

  const runningJobs = activeJobs.filter(
    (j) => j.status !== 'completed' && j.status !== 'failed'
  );
  const failedJobs = activeJobs.filter((j) => j.status === 'failed').slice(0, 2);

  const filteredTracks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tracks.filter((t) => {
      if (filterMode === 'favorites' && !t.favorite) return false;
      if (filterMode === 'stories' && !t.isStory) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.genres.some((g) => g.toLowerCase().includes(q)) ||
        (t.sagaTitle || '').toLowerCase().includes(q)
      );
    });
  }, [tracks, filterMode, search]);

  const handleAiSync = async (track: Track) => {
    setSyncingId(track.id);
    try {
      await onSyncLyricsAI(track);
    } finally {
      setSyncingId(null);
    }
  };

  return (
    <section
      className={`flex flex-col bg-[#111119] border-l border-white/[0.08] ${
        expanded ? 'flex-1 min-w-0' : 'hidden lg:flex lg:w-[360px] xl:w-[410px] shrink-0'
      }`}
    >
      {/* Header */}
      <div className="border-b border-white/[0.07] p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="font-display text-base font-bold text-white">
              {filterMode === 'favorites'
                ? 'Meus Favoritos'
                : filterMode === 'stories'
                ? 'Histórias & Sagas'
                : 'Feed & Biblioteca'}
            </h2>
            <span className="rounded-full bg-white/[0.07] px-2 py-0.5 text-[11px] font-semibold text-zinc-300">
              {filteredTracks.length}
            </span>
          </div>
          <div className="flex gap-1">
            {(
              [
                ['all', 'Todas'],
                ['stories', 'Histórias'],
                ['favorites', 'Favoritas'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => onFilterModeChange(key)}
                className={`rounded-lg px-2 py-1 text-[11px] font-semibold transition-all ${
                  filterMode === key
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/35'
                    : 'text-zinc-400 hover:text-white hover:bg-white/[0.04]'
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
            placeholder="Filtrar por título, gênero ou saga..."
            className="w-full rounded-xl border border-white/[0.07] bg-[#0D0D12] py-2 pl-9 pr-3 text-xs text-white placeholder-zinc-500 focus:border-amber-500/40 focus:outline-none"
          />
        </div>
      </div>

      {/* Scrollable Feed */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-3 pb-28">
        {/* Live Generation Queue */}
        {runningJobs.map((job) => (
          <div
            key={job.id}
            className="rounded-2xl border border-amber-500/35 bg-gradient-to-r from-amber-500/[0.1] via-[#16161F] to-violet-500/[0.08] p-3.5 space-y-2.5 shadow-lg shadow-amber-950/20"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Loader2 className="h-4 w-4 shrink-0 animate-spin text-amber-400" />
                <span className="truncate text-xs font-bold text-white">
                  {job.title || 'Produzindo nova música...'}
                </span>
              </div>
              <span className="font-mono-code text-[11px] font-semibold text-amber-300">
                {job.progress}%
              </span>
            </div>
            <p className="text-[11px] text-zinc-300">{job.stageLabel}</p>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/40">
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-500 via-orange-400 to-rose-500 transition-all duration-500"
                style={{ width: `${Math.max(8, job.progress)}%` }}
              />
            </div>
          </div>
        ))}

        {/* Recent Failed Jobs Notice */}
        {failedJobs.map((job) => (
          <div
            key={job.id}
            className="rounded-2xl border border-rose-500/35 bg-rose-500/10 p-3 text-xs text-rose-200 space-y-1"
          >
            <div className="font-semibold">Erro ao gerar "{job.title || 'faixa'}"</div>
            <p className="text-[11px] text-rose-300/90 leading-relaxed">{job.error}</p>
          </div>
        ))}

        {/* Empty State */}
        {filteredTracks.length === 0 && runningJobs.length === 0 && (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/10 bg-[#16161F]/50 px-6 py-12 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/10 text-amber-400 mb-3">
              <Music2 className="h-6 w-6" />
            </div>
            <h3 className="text-sm font-semibold text-white">Sua biblioteca está esperando</h3>
            <p className="mt-1 text-xs text-zinc-400 leading-relaxed">
              Clique em <strong>✨ Criar Música Sozinha</strong> ou crie uma{' '}
              <strong>📖 História Cantada</strong> para ver suas faixas aparecerem aqui.
            </p>
          </div>
        )}

        {/* Track Cards */}
        {filteredTracks.map((track) => {
          const isCurrent = currentTrack?.id === track.id;
          const isThisPlaying = isCurrent && isPlaying;
          return (
            <div
              key={track.id}
              className={`group relative rounded-2xl border p-3 transition-all ${
                isCurrent
                  ? 'border-amber-500/50 bg-gradient-to-br from-amber-500/[0.11] via-[#16161F] to-[#16161F] shadow-lg shadow-amber-950/20'
                  : 'border-white/[0.07] bg-[#16161F] hover:border-white/20'
              }`}
            >
              {/* Saga / Story Ribbon */}
              {track.isStory && (
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 rounded-md bg-violet-500/15 border border-violet-400/30 px-2 py-0.5 text-[10px] font-semibold text-violet-200">
                    <BookOpen className="h-3 w-3" />
                    {track.sagaTitle
                      ? `${track.sagaTitle} • Cap. ${track.chapterNumber}/${track.totalChapters}`
                      : 'História Cantada'}
                  </span>
                  {track.provider === 'demo' && (
                    <span className="rounded bg-white/[0.06] px-1.5 py-0.5 text-[9px] font-medium text-zinc-400">
                      DEMO
                    </span>
                  )}
                </div>
              )}

              <div className="flex gap-3">
                {/* Cover + Play Overlay */}
                <button
                  type="button"
                  onClick={() => onPlayTrack(track)}
                  className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-[#0D0D12] shadow-md"
                >
                  <img
                    src={track.coverUrl}
                    alt={track.title}
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = '/icons/icon-192.png';
                    }}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <div
                    className={`absolute inset-0 flex items-center justify-center bg-black/45 transition-opacity ${
                      isThisPlaying ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                    }`}
                  >
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-amber-500 text-[#0D0D12] shadow-lg">
                      {isThisPlaying ? (
                        <Pause className="h-4 w-4 fill-current" />
                      ) : (
                        <Play className="h-4 w-4 fill-current ml-0.5" />
                      )}
                    </span>
                  </div>
                </button>

                {/* Track Info */}
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-start justify-between gap-1.5">
                    <button
                      type="button"
                      onClick={() => onPlayTrack(track)}
                      className="truncate text-left text-sm font-bold text-white hover:text-amber-300 transition-colors"
                    >
                      {track.title}
                    </button>
                    <span className="shrink-0 font-mono-code text-[11px] text-zinc-400">
                      {formatDuration(track.duration)}
                    </span>
                  </div>

                  {/* Style Tags */}
                  <div className="flex flex-wrap items-center gap-1">
                    {track.genres.slice(0, 3).map((g) => (
                      <span
                        key={g}
                        className="rounded-md bg-white/[0.06] px-1.5 py-0.5 text-[10px] font-medium text-zinc-300"
                      >
                        {g}
                      </span>
                    ))}
                    {!track.isStory && track.provider === 'demo' && (
                      <span className="rounded bg-amber-500/10 px-1.5 py-0.5 text-[9px] font-semibold text-amber-300/90">
                        DEMO
                      </span>
                    )}
                    {(track.provider === 'colab-gpu' ||
                      track.provider === 'gemini' ||
                      track.provider === 'heartmula' ||
                      track.provider === 'heartmula-v2') && (
                      <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-300">
                        {track.modelUsed}
                      </span>
                    )}
                  </div>

                  <p className="truncate text-[11px] text-zinc-500">
                    {track.instrumentalOnly
                      ? 'Instrumental'
                      : `${track.voice.formation} • ${track.voice.timbre}`}
                  </p>
                </div>
              </div>

              {/* Action Bar */}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-1.5 border-t border-white/[0.06] pt-2.5">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onOpenHarmonize(track)}
                    title="Abrir no Estúdio Harmonizar & Consertar"
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/12 border border-emerald-500/25 px-2 py-1 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/25 transition-colors"
                  >
                    <Sliders className="h-3 w-3 text-emerald-400" />
                    Harmonizar
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenExtendEdit(track, 'extend')}
                    title="Estender Música"
                    className="inline-flex items-center gap-1 rounded-lg bg-white/[0.05] px-2 py-1 text-[11px] font-medium text-zinc-200 hover:bg-amber-500/20 hover:text-amber-200 transition-colors"
                  >
                    <PlusCircle className="h-3.5 w-3.5 text-amber-400" />
                    Estender
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenExtendEdit(track, 'edit')}
                    title="Editar Trecho no Lyria 4"
                    className="inline-flex items-center gap-1 rounded-lg bg-white/[0.05] px-2 py-1 text-[11px] font-medium text-zinc-300 hover:bg-violet-500/20 hover:text-violet-200 transition-colors"
                  >
                    <Wand2 className="h-3 w-3 text-violet-400" />
                    Editar
                  </button>
                  {!track.instrumentalOnly && (
                    <button
                      type="button"
                      disabled={syncingId === track.id}
                      onClick={() => handleAiSync(track)}
                      title="Sincronizar letra com precisão via IA"
                      className="inline-flex items-center gap-1 rounded-lg bg-white/[0.05] px-2 py-1 text-[11px] font-medium text-zinc-300 hover:bg-emerald-500/20 hover:text-emerald-200 transition-colors disabled:opacity-50"
                    >
                      {syncingId === track.id ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Sparkles className="h-3 w-3 text-emerald-400" />
                      )}
                      {track.lyricsSyncSource === 'ai-transcribed' ? 'Sinc. IA ✓' : 'Sinc. IA'}
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onToggleFavorite(track)}
                    title="Favoritar"
                    className={`rounded-lg p-1.5 transition-colors ${
                      track.favorite
                        ? 'text-rose-400 bg-rose-500/15'
                        : 'text-zinc-400 hover:bg-white/[0.06] hover:text-rose-300'
                    }`}
                  >
                    <Heart className={`h-3.5 w-3.5 ${track.favorite ? 'fill-current' : ''}`} />
                  </button>

                  {/* Download MP3 / WAV Dropdown */}
                  <div className="relative" data-dl-menu="true">
                    <button
                      type="button"
                      onClick={() => setOpenDlId(openDlId === track.id ? null : track.id)}
                      title="Baixar MP3 ou WAV"
                      className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/[0.06] hover:text-amber-300 transition-colors"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </button>
                    {openDlId === track.id && (
                      <div className="absolute right-0 bottom-9 z-30 w-36 rounded-xl border border-white/15 bg-[#1B1B27] p-1 shadow-2xl">
                        <button
                          type="button"
                          onClick={() => {
                            setOpenDlId(null);
                            onDownload(track, 'mp3');
                          }}
                          className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-medium text-zinc-200 hover:bg-amber-500/20 hover:text-amber-200"
                        >
                          <span>Baixar MP3</span>
                          <span className="text-[10px] text-zinc-400">Leve</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setOpenDlId(null);
                            onDownload(track, 'wav');
                          }}
                          className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-medium text-zinc-200 hover:bg-amber-500/20 hover:text-amber-200"
                        >
                          <span>Baixar WAV</span>
                          <span className="text-[10px] text-amber-400">Estúdio</span>
                        </button>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onDeleteTrack(track)}
                    title="Excluir faixa"
                    className="rounded-lg p-1.5 text-zinc-500 hover:bg-rose-500/15 hover:text-rose-400 transition-colors"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
