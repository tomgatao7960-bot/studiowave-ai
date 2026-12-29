import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Download,
  Heart,
  ListMusic,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AudioFormat, Track } from '../types/music';

interface FooterPlayerProps {
  track: Track | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  isMuted: boolean;
  onTogglePlay: () => void;
  onSeek: (seconds: number) => void;
  onVolumeChange: (val: number) => void;
  onToggleMute: () => void;
  onNext: () => void;
  onPrev: () => void;
  onToggleFavorite: (track: Track) => void;
  onDownload: (track: Track, format: AudioFormat) => void;
  onSyncLyricsAI: (track: Track) => Promise<void>;
}

function fmt(sec: number): string {
  const s = Math.max(0, Math.floor(sec || 0));
  return `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, '0')}`;
}

export const FooterPlayer: React.FC<FooterPlayerProps> = ({
  track,
  isPlaying,
  currentTime,
  duration,
  volume,
  isMuted,
  onTogglePlay,
  onSeek,
  onVolumeChange,
  onToggleMute,
  onNext,
  onPrev,
  onToggleFavorite,
  onDownload,
  onSyncLyricsAI,
}) => {
  const [lyricsOpen, setLyricsOpen] = useState(false);
  const [dlOpen, setDlOpen] = useState(false);
  const activeLineRef = useRef<HTMLButtonElement | null>(null);
  const dlMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!dlOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (dlMenuRef.current && !dlMenuRef.current.contains(e.target as Node)) {
        setDlOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDlOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [dlOpen]);

  const effectiveDuration = duration || track?.duration || 1;
  const progressRatio = Math.max(0, Math.min(1, currentTime / effectiveDuration));

  const activeLineIndex = track?.syncedLyrics
    ? track.syncedLyrics.findIndex((line, i) => {
        const nextLine = track.syncedLyrics[i + 1];
        return currentTime >= line.time && (nextLine ? currentTime < nextLine.time : true);
      })
    : -1;

  useEffect(() => {
    if (lyricsOpen && activeLineRef.current) {
      activeLineRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [activeLineIndex, lyricsOpen]);

  const bars = track?.waveform?.length ? track.waveform : Array.from({ length: 72 }, (_, i) => 0.25 + ((i * 19) % 70) / 100);

  const handleWaveformClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!track) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    onSeek(ratio * effectiveDuration);
  };

  return (
    <>
      {/* Expandable Synced Lyrics Studio Drawer */}
      {lyricsOpen && track && (
        <div className="fixed bottom-36 md:bottom-24 right-3 left-3 md:left-auto md:w-[460px] z-40 rounded-3xl border border-white/15 bg-[#14141E]/95 backdrop-blur-2xl shadow-2xl shadow-black/70 overflow-hidden flex flex-col max-h-[56vh] md:max-h-[60vh]">
          <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-3.5">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-display text-sm font-bold text-white">Letra Sincronizada</h3>
                <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
                  {track.lyricsSyncSource === 'ai-transcribed' ? 'Sincronia IA Exata' : 'Sincronia Automática'}
                </span>
              </div>
              <p className="text-[11px] text-zinc-400 truncate max-w-[260px]">{track.title}</p>
            </div>

            <div className="flex items-center gap-1.5">
              {!track.instrumentalOnly && (
                <button
                  type="button"
                  onClick={() => onSyncLyricsAI(track)}
                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/20"
                >
                  <Sparkles className="h-3 w-3" />
                  Precisão IA
                </button>
              )}
              <button
                type="button"
                onClick={() => setLyricsOpen(false)}
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white"
              >
                <ChevronDown className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-2">
            {track.instrumentalOnly ? (
              <p className="py-8 text-center text-xs text-zinc-400">
                Esta faixa é puramente instrumental.
              </p>
            ) : track.syncedLyrics && track.syncedLyrics.length > 0 ? (
              track.syncedLyrics.map((line, idx) => {
                const isActive = idx === activeLineIndex;
                const isSection = line.text.startsWith('[') && line.text.endsWith(']');
                return (
                  <button
                    key={`${idx}-${line.time}`}
                    ref={isActive ? activeLineRef : undefined}
                    type="button"
                    onClick={() => onSeek(line.time)}
                    className={`block w-full text-left rounded-xl px-3 py-1.5 transition-all ${
                      isSection
                        ? 'font-mono-code text-[11px] font-bold uppercase tracking-wider text-amber-400/90 pt-3'
                        : isActive
                        ? 'bg-gradient-to-r from-amber-500/20 to-rose-500/10 text-base font-bold text-white scale-[1.01] border-l-2 border-amber-400'
                        : idx < activeLineIndex
                        ? 'text-sm text-zinc-500 hover:text-zinc-300'
                        : 'text-sm text-zinc-300 hover:text-white hover:bg-white/[0.04]'
                    }`}
                  >
                    {line.text}
                  </button>
                );
              })
            ) : (
              <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-zinc-300">
                {track.lyrics}
              </pre>
            )}
          </div>
        </div>
      )}

      {/* Fixed Bottom Global Player Bar (sits above mobile tab bar on small screens) */}
      <footer className="fixed bottom-16 md:bottom-0 left-0 right-0 z-40 h-16 md:h-20 border-t border-white/[0.09] bg-[#101017]/95 backdrop-blur-xl px-3 md:px-4">
        <div className="mx-auto flex h-full max-w-[1920px] items-center justify-between gap-2.5 md:gap-4">
          {/* Left: Now Playing Info */}
          <div className="flex flex-1 md:flex-none md:w-64 shrink-0 items-center gap-2.5 md:gap-3 min-w-0">
            {track ? (
              <>
                <img
                  src={track.coverUrl}
                  alt={track.title}
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = '/icons/icon-192.png';
                  }}
                  className="h-10 w-10 md:h-12 md:w-12 shrink-0 rounded-xl border border-white/10 object-cover shadow-md"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <p className="truncate text-xs md:text-sm font-bold text-white">{track.title}</p>
                  </div>
                  <p className="truncate text-[10px] md:text-[11px] text-zinc-400">
                    {track.sagaTitle
                      ? `Cap. ${track.chapterNumber}/${track.totalChapters} • ${track.sagaTitle}`
                      : track.genres.slice(0, 2).join(' • ')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleFavorite(track)}
                  className={`hidden sm:inline-flex shrink-0 rounded-lg p-1.5 transition-colors ${
                    track.favorite ? 'text-rose-400' : 'text-zinc-500 hover:text-rose-300'
                  }`}
                >
                  <Heart className={`h-4 w-4 ${track.favorite ? 'fill-current' : ''}`} />
                </button>
              </>
            ) : (
              <div className="flex items-center gap-2.5 text-zinc-500">
                <div className="flex h-10 w-10 md:h-11 md:w-11 items-center justify-center rounded-xl border border-white/[0.07] bg-[#16161F]">
                  <Play className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-zinc-300">StudioWave Player</p>
                  <p className="text-[10px] md:text-[11px] text-zinc-500">Selecione ou gere uma faixa</p>
                </div>
              </div>
            )}
          </div>

          {/* Mobile Quick Controls (Letra + Play/Pause) */}
          <div className="flex md:hidden items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={!track}
              onClick={() => setLyricsOpen(!lyricsOpen)}
              className={`rounded-xl border p-2 transition-all disabled:opacity-35 ${
                lyricsOpen
                  ? 'border-amber-500/50 bg-amber-500/20 text-amber-200'
                  : 'border-white/10 bg-white/[0.05] text-zinc-300'
              }`}
              title="Letra Sincronizada"
            >
              <ListMusic className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={!track}
              onClick={onTogglePlay}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-amber-500 to-rose-500 text-[#0D0D12] shadow-lg shadow-amber-500/25 disabled:opacity-35"
            >
              {isPlaying ? (
                <Pause className="h-4 w-4 fill-current" />
              ) : (
                <Play className="h-4 w-4 fill-current ml-0.5" />
              )}
            </button>
          </div>

          {/* Center: Transport + Interactive Waveform (Desktop) */}
          <div className="hidden md:flex flex-1 max-w-2xl items-center gap-3">
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                disabled={!track}
                onClick={onPrev}
                className="rounded-lg p-1.5 text-zinc-400 hover:text-white disabled:opacity-30"
              >
                <SkipBack className="h-4 w-4" />
              </button>
              <button
                type="button"
                disabled={!track}
                onClick={onTogglePlay}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-amber-500 to-rose-500 text-[#0D0D12] shadow-lg shadow-amber-500/25 transition-transform hover:scale-105 active:scale-95 disabled:opacity-35"
              >
                {isPlaying ? (
                  <Pause className="h-4 w-4 fill-current" />
                ) : (
                  <Play className="h-4 w-4 fill-current ml-0.5" />
                )}
              </button>
              <button
                type="button"
                disabled={!track}
                onClick={onNext}
                className="rounded-lg p-1.5 text-zinc-400 hover:text-white disabled:opacity-30"
              >
                <SkipForward className="h-4 w-4" />
              </button>
            </div>

            {/* Waveform Progress Scrubber */}
            <div className="flex flex-1 items-center gap-2.5 min-w-0">
              <span className="w-9 text-right font-mono-code text-[11px] text-zinc-400 shrink-0">
                {fmt(currentTime)}
              </span>

              <div
                onClick={handleWaveformClick}
                className="group relative flex h-11 flex-1 cursor-pointer items-center gap-[2px] rounded-xl bg-white/[0.02] px-1.5"
                title="Clique na onda sonora para avançar ou voltar"
              >
                {bars.map((amp, i) => {
                  const barRatio = i / bars.length;
                  const played = barRatio <= progressRatio;
                  const heightPct = Math.max(16, Math.min(100, Math.round(amp * 100)));
                  return (
                    <div
                      key={i}
                      style={{ height: `${heightPct}%` }}
                      className={`flex-1 rounded-full transition-colors ${
                        played
                          ? 'bg-gradient-to-t from-amber-500 to-rose-400'
                          : 'bg-white/15 group-hover:bg-white/25'
                      }`}
                    />
                  );
                })}
              </div>

              <span className="w-9 font-mono-code text-[11px] text-zinc-400 shrink-0">
                {fmt(track ? effectiveDuration : 0)}
              </span>
            </div>
          </div>

          {/* Right: Synced Lyrics + Volume + Download */}
          <div className="hidden md:flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              disabled={!track}
              onClick={() => setLyricsOpen(!lyricsOpen)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-all disabled:opacity-35 ${
                lyricsOpen
                  ? 'border-amber-500/50 bg-amber-500/20 text-amber-200'
                  : 'border-white/10 bg-white/[0.04] text-zinc-300 hover:text-white'
              }`}
            >
              <ListMusic className="h-3.5 w-3.5" />
              Letra
            </button>

            {/* Volume */}
            <div className="flex items-center gap-2 w-28">
              <button
                type="button"
                onClick={onToggleMute}
                className="text-zinc-400 hover:text-white"
              >
                {isMuted || volume === 0 ? (
                  <VolumeX className="h-4 w-4" />
                ) : (
                  <Volume2 className="h-4 w-4" />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={isMuted ? 0 : volume}
                onChange={(e) => onVolumeChange(Number(e.target.value))}
                className="studio-slider w-full"
              />
            </div>

            {/* Download Button */}
            <div className="relative" ref={dlMenuRef}>
              <button
                type="button"
                disabled={!track}
                onClick={() => setDlOpen(!dlOpen)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.05] px-3 py-2 text-xs font-semibold text-zinc-200 hover:border-amber-500/40 hover:text-amber-200 disabled:opacity-35"
              >
                <Download className="h-3.5 w-3.5" />
                Baixar
              </button>
              {dlOpen && track && (
                <div className="absolute right-0 bottom-12 z-50 w-40 rounded-xl border border-white/15 bg-[#1B1B27] p-1.5 shadow-2xl">
                  <button
                    type="button"
                    onClick={() => {
                      setDlOpen(false);
                      onDownload(track, 'mp3');
                    }}
                    className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-xs font-medium text-zinc-200 hover:bg-amber-500/20 hover:text-amber-200"
                  >
                    <span>Download MP3</span>
                    <span className="text-[10px] text-zinc-400">320k</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDlOpen(false);
                      onDownload(track, 'wav');
                    }}
                    className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-xs font-medium text-zinc-200 hover:bg-amber-500/20 hover:text-amber-200"
                  >
                    <span>Download WAV</span>
                    <span className="text-[10px] text-amber-400">Lossless</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </footer>
    </>
  );
};
