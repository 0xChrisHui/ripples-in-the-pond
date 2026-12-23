type AudioSource = Pick<HTMLAudioElement, 'addEventListener' | 'currentTime' | 'duration' | 'paused' | 'ended'>;

export type PlayerAudioHandlers = {
  /** 正在播放且已通知录音开始；用来区分「我们自己停的」和「系统停的」。 */
  isLive: () => boolean;
  onDuration: (seconds: number) => void;
  onBuffering: (buffering: boolean) => void;
  onEnded: (positionSeconds: number) => void;
  /** 拔耳机、来电、断流等外部中断；failed 表示音频本身出错，可以重试。 */
  onInterrupted: (failed: boolean) => void;
};

/**
 * 把共享音频的真实状态同步给播放器。
 * 主动停止/换曲都会先把 isLive 变为 false 再等到 pause 事件，因此这里不会重复收尾。
 */
export function bindPlayerAudio(audio: AudioSource, handlers: PlayerAudioHandlers): void {
  audio.addEventListener('loadedmetadata', () => handlers.onDuration(audio.duration || 0));
  audio.addEventListener('ended', () => handlers.onEnded(audio.currentTime));
  audio.addEventListener('pause', () => {
    // 自然播完也会先发 pause，那时 ended 已为 true
    if (handlers.isLive() && audio.paused && !audio.ended) handlers.onInterrupted(false);
  });
  audio.addEventListener('error', () => { if (handlers.isLive()) handlers.onInterrupted(true); });
  audio.addEventListener('waiting', () => { if (handlers.isLive()) handlers.onBuffering(true); });
  audio.addEventListener('playing', () => { if (handlers.isLive()) handlers.onBuffering(false); });
}
