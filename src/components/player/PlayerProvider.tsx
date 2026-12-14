'use client';

import { createContext, useContext, useRef, useState, useCallback, useEffect, type ReactNode } from 'react';
import type { Track } from '@/src/types/tracks';
import { getTrackAudioSources, playTrackSources, prepareTrackAudio } from './track-audio';
import { requestPlaybackFocus, subscribePlaybackFocus } from './playback-focus';

/** 播放生命周期回调（B2 录制用） */
export interface PlayerLifecycle {
  onBeforePlay?: (track: Track) => void;
  onPlayStart?: (track: Track) => void;
  onPlayEnd?: (positionSeconds: number) => void;
}
type RecordingPreview = { id: string; prepare?: () => Promise<boolean> };
interface PlayerState {
  playing: boolean;
  playbackError: string | null;
  currentTrack: Track | null;
  duration: number;
  /** 播放开始时的 audio.currentTime（一般为 0；中途 resume 不为 0） */
  startedAt: number;
  previewId: string | null;
  toggle: (track: Track, preview?: RecordingPreview) => Promise<void>;
  stopPreview: (id: string) => void;
  stop: () => void;
  prepare: (track: Track) => void;
  seek: (positionSeconds: number) => void;
  subscribe: (lifecycle: PlayerLifecycle) => () => void;
  getCurrentTime: () => number;
  getAudioElement: () => HTMLAudioElement | null;
}

const PlayerContext = createContext<PlayerState | null>(null);
/** 全局 Track 播放器：HTMLAudio 流式首播，与合奏录制接口保持兼容。 */
export function PlayerProvider({ children }: { children: ReactNode }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const loadingRef = useRef<string | null>(null);
  const requestRef = useRef(0);
  const previewRequest = useRef<RecordingPreview | null>(null);
  const activePreview = useRef<string | null>(null);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const lifecycleStartedRef = useRef(false);
  const [playing, setPlaying] = useState(false);
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  const [currentTrack, setCurrentTrack] = useState<Track | null>(null);
  const [duration, setDuration] = useState(0);
  const [startedAt, setStartedAt] = useState(0);
  const listenersRef = useRef<Set<PlayerLifecycle>>(new Set());
  const subscribe = useCallback((lifecycle: PlayerLifecycle) => {
    listenersRef.current.add(lifecycle);
    return () => { listenersRef.current.delete(lifecycle); };
  }, []);
  const notifyBeforePlay = useCallback((track: Track) => {
    listenersRef.current.forEach((l) => l.onBeforePlay?.(track));
  }, []);
  const notifyStart = useCallback((track: Track) => {
    listenersRef.current.forEach((l) => l.onPlayStart?.(track));
  }, []);
  const notifyEnd = useCallback((positionSeconds: number) => {
    listenersRef.current.forEach((l) => l.onPlayEnd?.(positionSeconds));
  }, []);

  const getAudio = useCallback(() => {
    if (!audioRef.current) {
      const audio = new Audio();
      audio.preload = 'auto';
      // 赋 src 前设置跨域属性，保持音频能量分析可用。
      audio.crossOrigin = 'anonymous';
      audio.addEventListener('loadedmetadata', () => {
        if (audioRef.current === audio) setDuration(audio.duration || 0);
      });
      audio.addEventListener('ended', () => {
        if (audioRef.current === audio) {
          setPlaying(false);
          setCurrentTrack(null);
          activePreview.current = null;
          setPreviewId(null);
          setDuration(0);
          setStartedAt(0);
          if (lifecycleStartedRef.current) {
            lifecycleStartedRef.current = false;
            notifyEnd(audio.currentTime);
          }
        }
      });
      audioRef.current = audio;
    }
    return audioRef.current;
  }, [notifyEnd]);
  const prepare = useCallback((track: Track) => {
    if (loadingRef.current || lifecycleStartedRef.current) return;
    prepareTrackAudio(getAudio(), getTrackAudioSources(track));
  }, [getAudio]);
  const play = useCallback(async (track: Track, id: string | null) => {
    const loadingKey = JSON.stringify([track.id, id]);
    if (loadingRef.current === loadingKey) return;
    requestPlaybackFocus(audioRef);
    const request = ++requestRef.current;
    setPlaybackError(null);
    loadingRef.current = loadingKey;
    activePreview.current = id;
    setPreviewId(null);
    notifyBeforePlay(track);
    const audio = getAudio();
    audio.pause();
    if (lifecycleStartedRef.current) {
      lifecycleStartedRef.current = false;
      notifyEnd(audio.currentTime);
    }

    const sources = getTrackAudioSources(track);
    if (sources.length === 0) {
      loadingRef.current = null;
      setPlaybackError(track.id);
      console.error('[player] 永久音频尚未冻结', { trackId: track.id });
      return;
    }

    // 乐观 UI：立即变 playing（HTMLAudio 真正出声 < 100ms 通常体感即时）
    setCurrentTrack(track);
    setPlaying(true);
    setStartedAt(audio.currentTime || 0);
    setDuration(audio.duration || 0);

    try {
      const source = await playTrackSources(
        audio,
        sources,
        () => requestRef.current === request,
        undefined,
        () => setPlaybackError(track.id),
      );
      if (!source || requestRef.current !== request) return;
      lifecycleStartedRef.current = true;
      setPreviewId(id);
      setStartedAt(audio.currentTime || 0);
      setDuration(audio.duration || 0);
      notifyStart(track);
    } catch (err) {
      if (requestRef.current !== request) return;
      loadingRef.current = null;
      console.error('[player] play failed', { trackId: track.id, err });
      setPlaying(false);
      setCurrentTrack(null);
      setDuration(0);
      setStartedAt(0);
      return;
    }

    if (loadingRef.current === loadingKey) loadingRef.current = null;
  }, [getAudio, notifyBeforePlay, notifyEnd, notifyStart]);

  const stop = useCallback(() => {
    requestRef.current += 1;
    previewRequest.current = null;
    activePreview.current = null;
    setPreviewId(null);
    loadingRef.current = null;
    setPlaybackError(null);
    const audio = audioRef.current;
    const positionSeconds = audio?.currentTime ?? 0;
    if (audio) {
      audio.pause();
      audio.currentTime = 0;
    }
    setCurrentTrack(null);
    setPlaying(false);
    setDuration(0);
    setStartedAt(0);
    if (lifecycleStartedRef.current) {
      lifecycleStartedRef.current = false;
      notifyEnd(positionSeconds);
    }
  }, [notifyEnd]);

  useEffect(() => subscribePlaybackFocus(audioRef, stop), [stop]);

  const toggle = useCallback(async (track: Track, preview?: RecordingPreview) => {
    const id = preview?.id ?? null;
    previewRequest.current = preview ?? null;
    if (playing && currentTrack?.id === track.id && activePreview.current === id) {
      stop();
      return;
    }
    if (preview?.prepare && (!await preview.prepare() || previewRequest.current !== preview)) return;
    await play(track, id);
  }, [playing, currentTrack, play, stop]);
  const stopPreview = useCallback((id: string) => {
    if (previewRequest.current?.id === id) previewRequest.current = null;
    if (activePreview.current !== id) return;
    const otherPreview = previewRequest.current;
    stop();
    previewRequest.current = otherPreview;
  }, [stop]);
  const getCurrentTime = useCallback(() => {
    return audioRef.current?.currentTime ?? 0;
  }, []);

  const seek = useCallback((positionSeconds: number) => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(positionSeconds)) return;
    const limit = Number.isFinite(audio.duration) ? audio.duration : duration;
    audio.currentTime = Math.min(Math.max(0, limit), Math.max(0, positionSeconds));
  }, [duration]);
  const getAudioElement = useCallback(() => audioRef.current, []);
  return (
    <PlayerContext value={{
      playing, playbackError, currentTrack, duration, startedAt, previewId,
      toggle, stop, stopPreview, prepare, seek, subscribe, getCurrentTime, getAudioElement,
    }}>
      {children}
    </PlayerContext>
  );
}

export function usePlayer(): PlayerState {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error('usePlayer 必须在 PlayerProvider 内使用');
  return ctx;
}
