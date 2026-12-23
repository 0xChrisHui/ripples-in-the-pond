import type { Track } from '@/src/types/tracks';

/** 播放生命周期回调（B2 录制用） */
export interface PlayerLifecycle {
  onBeforePlay?: (track: Track) => void;
  onPlayStart?: (track: Track) => void;
  onPlayEnd?: (positionSeconds: number) => void;
}
export type RecordingPreview = { id: string; prepare?: () => Promise<boolean> };
export type PlayRequest = { track: Track; preview: RecordingPreview | null };
export interface PlayerState {
  playing: boolean;
  playbackError: string | null;
  /** 正在等第一声，或播放中途在等网络 */
  loading: boolean;
  /** 没放成的那首；重试、停止或播放别的曲目后清空 */
  failedTrack: Track | null;
  retry: () => Promise<void>;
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
