import { useCallback, useEffect, useRef, useState } from 'react';
import { Track } from '../types/music';

export function useAudioPlayer(tracks: Track[], maxPlaySeconds?: number) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const maxPlayRef = useRef<number | undefined>(maxPlaySeconds);
  maxPlayRef.current = maxPlaySeconds;
  const [currentTrack, setCurrentTrack] = useState<Track | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(0.85);
  const [isMuted, setIsMuted] = useState(false);

  // Sync updated track metadata (e.g. favorite toggle or AI-synced lyrics) and stop if deleted
  useEffect(() => {
    if (!currentTrack) return;
    const fresh = tracks.find((t) => t.id === currentTrack.id);
    if (!fresh) {
      const audio = audioRef.current;
      if (audio) {
        audio.pause();
        audio.removeAttribute('src');
        audio.load();
      }
      setCurrentTrack(null);
      setIsPlaying(false);
      setCurrentTime(0);
      setDuration(0);
      return;
    }
    if (fresh !== currentTrack) {
      setCurrentTrack(fresh);
    }
  }, [tracks, currentTrack]);

  // Recompute displayed duration when maxPlaySeconds changes while a track is loaded
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !currentTrack) return;
    const rawDur =
      Number.isFinite(audio.duration) && audio.duration > 0
        ? audio.duration
        : currentTrack.duration || 0;
    const limit = maxPlaySeconds ? Math.min(600, maxPlaySeconds) : 600;
    setDuration(Math.min(rawDur, limit));
  }, [maxPlaySeconds, currentTrack]);

  // Initialize single persistent HTMLAudioElement
  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'metadata';
    audio.volume = volume;
    audioRef.current = audio;

    const onTimeUpdate = () => {
      const limit = maxPlayRef.current ? Math.min(600, maxPlayRef.current) : 600;
      if (audio.currentTime >= limit) {
        audio.pause();
        audio.currentTime = limit;
        setCurrentTime(limit);
        return;
      }
      setCurrentTime(audio.currentTime || 0);
    };
    const onLoadedMetadata = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        const limit = maxPlayRef.current ? Math.min(600, maxPlayRef.current) : 600;
        setDuration(Math.min(audio.duration, limit));
      }
    };
    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);

    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('loadedmetadata', onLoadedMetadata);
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);

    return () => {
      audio.pause();
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('loadedmetadata', onLoadedMetadata);
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
    };
  }, []);

  const playTrack = useCallback((track: Track) => {
    const audio = audioRef.current;
    if (!audio) return;

    if (currentTrack?.id === track.id) {
      if (audio.paused) {
        void audio.play();
      } else {
        audio.pause();
      }
      return;
    }

    setCurrentTrack(track);
    setCurrentTime(0);
    setDuration(track.duration || 0);
    audio.src = track.audioUrl;
    audio.currentTime = 0;
    void audio.play().catch((err) => {
      console.warn('Autoplay blocked or audio error:', err);
    });
  }, [currentTrack]);

  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !currentTrack) return;
    if (audio.paused) {
      void audio.play();
    } else {
      audio.pause();
    }
  }, [currentTrack]);

  const seek = useCallback((seconds: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    const rawMax = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : duration;
    const limit = maxPlayRef.current ? Math.min(600, maxPlayRef.current) : 600;
    const maxDur = Math.min(rawMax || 0, limit);
    const clamped = Math.max(0, Math.min(maxDur, seconds));
    audio.currentTime = clamped;
    setCurrentTime(clamped);
  }, [duration]);

  const setVolume = useCallback((val: number) => {
    const clamped = Math.max(0, Math.min(1, val));
    setVolumeState(clamped);
    setIsMuted(clamped === 0);
    if (audioRef.current) {
      audioRef.current.volume = clamped;
      audioRef.current.muted = clamped === 0;
    }
  }, []);

  const toggleMute = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const next = !isMuted;
    setIsMuted(next);
    audio.muted = next;
  }, [isMuted]);

  const playNext = useCallback(() => {
    if (!currentTrack || tracks.length === 0) return;
    // If inside a Saga, advance in chapter order!
    if (currentTrack.sagaId) {
      const sagaChapters = tracks
        .filter((t) => t.sagaId === currentTrack.sagaId)
        .sort((a, b) => (a.chapterNumber || 0) - (b.chapterNumber || 0));
      const idx = sagaChapters.findIndex((t) => t.id === currentTrack.id);
      if (idx !== -1 && idx + 1 < sagaChapters.length) {
        playTrack(sagaChapters[idx + 1]);
        return;
      }
    }
    const idx = tracks.findIndex((t) => t.id === currentTrack.id);
    if (idx === -1) return;
    const next = tracks[(idx + 1) % tracks.length];
    if (next) playTrack(next);
  }, [currentTrack, tracks, playTrack]);

  const playPrev = useCallback(() => {
    if (!currentTrack || tracks.length === 0) return;
    if (currentTime > 3) {
      seek(0);
      return;
    }
    const idx = tracks.findIndex((t) => t.id === currentTrack.id);
    if (idx === -1) return;
    const prev = tracks[(idx - 1 + tracks.length) % tracks.length];
    if (prev) playTrack(prev);
  }, [currentTrack, tracks, currentTime, seek, playTrack]);

  // Auto-advance when track ends (great for Saga playback!)
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const onEnded = () => {
      setIsPlaying(false);
      if (currentTrack?.sagaId) {
        const sagaChapters = tracks
          .filter((t) => t.sagaId === currentTrack.sagaId)
          .sort((a, b) => (a.chapterNumber || 0) - (b.chapterNumber || 0));
        const idx = sagaChapters.findIndex((t) => t.id === currentTrack.id);
        if (idx !== -1 && idx + 1 < sagaChapters.length) {
          playTrack(sagaChapters[idx + 1]);
        }
      }
    };
    audio.addEventListener('ended', onEnded);
    return () => audio.removeEventListener('ended', onEnded);
  }, [currentTrack, tracks, playTrack]);

  return {
    currentTrack,
    isPlaying,
    currentTime,
    duration,
    volume,
    isMuted,
    playTrack,
    togglePlay,
    seek,
    setVolume,
    toggleMute,
    playNext,
    playPrev,
  };
}
