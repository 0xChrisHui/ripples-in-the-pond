import { decodeSounds, downloadSounds } from '../../jam/sound-loader';
import { getLocalSoundUrl, VALID_SOUND_KEYS } from '../../../lib/sound-set';

export interface PreviewSoundsState { ready: boolean; decodeReady: boolean }

interface Dependencies {
  download: () => Promise<Map<string, ArrayBuffer>>;
  createContext: () => AudioContext;
  /** 最后一行离开后过多久释放；翻页时旧行先卸载、新行再挂载，不能立刻关。 */
  releaseAfterMs: number;
}

const FILES = VALID_SOUND_KEYS.map((key) => [key, getLocalSoundUrl(key)] as const);
const IDLE: PreviewSoundsState = { ready: false, decodeReady: false };

/**
 * /me 录音试听的音效引擎：所有行共用一份下载、一个 AudioContext。
 * 与合奏引擎契约一致：下载不碰 AudioContext；用户点播放后才创建，挂起时在下次点按里恢复。
 */
export function createPreviewSounds(dependencies: Dependencies) {
  const listeners = new Set<() => void>();
  let state = IDLE;
  let users = 0;
  let raw: Map<string, ArrayBuffer> | null = null;
  let loading: Promise<void> | null = null;
  let context: AudioContext | null = null;
  let buffers: Map<string, AudioBuffer> | null = null;
  let decoding = false;
  let releaseTimer: ReturnType<typeof setTimeout> | null = null;

  const update = (patch: Partial<PreviewSoundsState>) => {
    state = { ...state, ...patch };
    listeners.forEach((listener) => listener());
  };
  const load = () => {
    if (raw || loading) return;
    loading = dependencies.download().then((sounds) => {
      // 一个都没下到（断网）时不缓存，点播放时会再下一次
      if (sounds.size > 0) raw = sounds;
      update({ ready: true });
    }).finally(() => { loading = null; });
  };
  const release = () => {
    releaseTimer = null;
    const closing = context;
    context = null; buffers = null;
    if (state.decodeReady) update({ decodeReady: false });
    closing?.close().catch((error: unknown) => console.warn('[preview-sounds] 关闭音频失败', error));
  };
  const resume = () => {
    if (context?.state !== 'suspended') return;
    context.resume().catch((error: unknown) => console.warn('[preview-sounds] 恢复音频失败', error));
  };

  return {
    getState: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    /** 一行录音开始使用；返回释放函数。 */
    acquire() {
      users += 1;
      if (releaseTimer !== null) { clearTimeout(releaseTimer); releaseTimer = null; }
      load();
      return () => {
        users -= 1;
        if (users === 0) releaseTimer = setTimeout(release, dependencies.releaseAfterMs);
      };
    },
    async triggerDecode() {
      if (decoding || buffers || !state.ready) return;
      decoding = true;
      const current = context ?? dependencies.createContext();
      context = current;
      try {
        if (!raw) { load(); await loading; }
        const decoded = await decodeSounds(raw ?? new Map<string, ArrayBuffer>(), (data) => current.decodeAudioData(data));
        if (context !== current) return; // 解码途中已离开
        if (decoded.size === 0) throw new Error('没有可用的音效');
        buffers = decoded;
        update({ decodeReady: true });
      } catch (error) {
        console.error('[preview-sounds] 音效解码失败，可重试', error);
      } finally {
        decoding = false;
      }
    },
    playSound(key: string) {
      const buffer = buffers?.get(key);
      if (!buffer || !context) return;
      resume();
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(context.destination);
      source.start();
    },
    resume,
  };
}

export const previewSounds = createPreviewSounds({
  download: () => downloadSounds(FILES),
  createContext: () => new AudioContext(),
  releaseAfterMs: 5000,
});
