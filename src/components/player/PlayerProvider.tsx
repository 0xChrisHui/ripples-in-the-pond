'use client';

import { createContext, useContext, useRef, useState, useCallback, useEffect, type ReactNode } from 'react';
import type { Track } from '@/src/types/tracks';
import { getTrackAudioSources, playTrackSources, prepareTrackAudio } from './track-audio';
import { requestPlaybackFocus, subscribePlaybackFocus } from './playback-focus';
import { bindPlayerAudio } from './session/audio-events';
import type { PlayerLifecycle, PlayerState, PlayRequest, RecordingPreview } from './session/types';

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
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState<PlayRequest | null>(null);
  const liveRequest = useRef<PlayRequest | null>(null);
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

  const clearPlayback = useCallback(() => {
    activePreview.current = null;
    setPreviewId(null);
    setCurrentTrack(null);
    setPlaying(false);
    setLoading(false);
    setDuration(0);
    setStartedAt(0);
  }, []);
  /** 每次开播只收尾一次，录音靠它保存。 */
  const finishLifecycle = useCallback((positionSeconds: number) => {
    if (!lifecycleStartedRef.current) return;
    lifecycleStartedRef.current = false;
    notifyEnd(positionSeconds);
  }, [notifyEnd]);
  const stop = useCallback(() => {
    requestRef.current += 1;
    previewRequest.current = null;
    loadingRef.current = null;
    setPlaybackError(null);
    setFailed(null);
    const audio = audioRef.current;
    const positionSeconds = audio?.currentTime ?? 0;
    const live = lifecycleStartedRef.current;
    lifecycleStartedRef.current = false;
    if (audio) {
      audio.pause();
      audio.currentTime = 0;
    }
    clearPlayback();
    if (live) notifyEnd(positionSeconds);
  }, [clearPlayback, notifyEnd]);

  const getAudio = useCallback(() => {
    if (!audioRef.current) {
      const audio = new Audio();
      audio.preload = 'auto';
      // 赋 src 前设置跨域属性，保持音频能量分析可用。
      audio.crossOrigin = 'anonymous';
      bindPlayerAudio(audio, {
        isLive: () => lifecycleStartedRef.current,
        onDuration: setDuration,
        onBuffering: setLoading,
        onEnded: (positionSeconds) => { clearPlayback(); finishLifecycle(positionSeconds); },
        onInterrupted: (broken) => {
          const interrupted = liveRequest.current;
          stop();
          if (broken) setFailed(interrupted);
        },
      });
      audioRef.current = audio;
    }
    return audioRef.current;
  }, [clearPlayback, finishLifecycle, stop]);
  const prepare = useCallback((track: Track) => {
    if (loadingRef.current || lifecycleStartedRef.current) return;
    prepareTrackAudio(getAudio(), getTrackAudioSources(track));
  }, [getAudio]);
  const play = useCallback(async (track: Track, preview: RecordingPreview | null) => {
    const id = preview?.id ?? null;
    const loadingKey = JSON.stringify([track.id, id]);
    if (loadingRef.current === loadingKey) return;
    requestPlaybackFocus(audioRef);
    const request = ++requestRef.current;
    setPlaybackError(null);
    setFailed(null);
    loadingRef.current = loadingKey;
    activePreview.current = id;
    setPreviewId(null);
    notifyBeforePlay(track);
    const audio = getAudio();
    audio.pause();
    finishLifecycle(audio.currentTime);

    const sources = getTrackAudioSources(track);
    if (sources.length === 0) {
      loadingRef.current = null;
      clearPlayback();
      setPlaybackError(track.id);
      setFailed({ track, preview });
      console.error('[player] 永久音频尚未冻结', { trackId: track.id });
      return;
    }

    // 乐观 UI：立即变 playing（HTMLAudio 真正出声 < 100ms 通常体感即时）
    setCurrentTrack(track);
    setPlaying(true);
    setLoading(true);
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
      liveRequest.current = { track, preview };
      setLoading(false);
      setPreviewId(id);
      setStartedAt(audio.currentTime || 0);
      setDuration(audio.duration || 0);
      notifyStart(track);
    } catch (err) {
      if (requestRef.current !== request) return;
      loadingRef.current = null;
      console.error('[player] play failed', { trackId: track.id, err });
      clearPlayback();
      setFailed({ track, preview });
      return;
    }

    if (loadingRef.current === loadingKey) loadingRef.current = null;
  }, [clearPlayback, finishLifecycle, getAudio, notifyBeforePlay, notifyStart]);

  useEffect(() => subscribePlaybackFocus(audioRef, stop), [stop]);

  const toggle = useCallback(async (track: Track, preview?: RecordingPreview) => {
    const id = preview?.id ?? null;
    previewRequest.current = preview ?? null;
    if (playing && currentTrack?.id === track.id && activePreview.current === id) {
      stop();
      return;
    }
    if (preview?.prepare && (!await preview.prepare() || previewRequest.current !== preview)) return;
    await play(track, preview ?? null);
  }, [playing, currentTrack, play, stop]);
  const retry = useCallback(async () => {
    if (failed) await toggle(failed.track, failed.preview ?? undefined);
  }, [failed, toggle]);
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
      playing, playbackError, loading, failedTrack: failed?.track ?? null, retry, currentTrack, duration, startedAt, previewId,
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
