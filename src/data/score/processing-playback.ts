import 'server-only';
import soundSet from '@/data/sound-sets/current-33.json';
import { normalizeScoreEvents } from '@/src/features/score-playback/types';
import type { ScoreAudioIdentity, ScorePlaybackBootstrap } from '@/src/features/score-playback/types';

/** 入队时钉住的底曲与声音集身份；旧队列行可能为空。 */
export type ProcessingPins = {
  base_ar_tx_id: string | null; base_sha256: string | null; base_bytes: number | null;
  sounds_map_ar_tx_id: string | null;
};

/**
 * 制作中的唱片还没有 verified snapshot，这里用数据库里的按键事件 + 队列钉住的资源身份拼出播放输入，
 * 听到的就是即将上链的同一组声音。拼不出来返回 null，页面退回不可播放。
 */
export function buildProcessingPlayback(
  pins: ProcessingPins, rawEvents: unknown,
): ScorePlaybackBootstrap | null {
  const { base_ar_tx_id: baseId, base_sha256: sha256, base_bytes: bytes } = pins;
  if (!baseId || !sha256 || !bytes || pins.sounds_map_ar_tx_id !== soundSet.manifest.arTxId) return null;
  try {
    const events = normalizeScoreEvents(rawEvents);
    const used = new Set<string>(events.map((event) => event.key));
    const sounds: Record<string, ScoreAudioIdentity> = Object.fromEntries(soundSet.entries
      .filter((entry) => used.has(entry.key))
      .map((entry) => [entry.key, {
        ref: `ar://${entry.arTxId}` as const, sha256: entry.sha256, bytes: entry.bytes,
        mime: 'audio/mpeg' as const, integrity: 'canonical' as const,
      }]));
    const base: ScoreAudioIdentity = {
      ref: `ar://${baseId}`, sha256, bytes, mime: 'audio/mpeg', integrity: 'canonical',
    };
    return {
      schema: 'ripples.score-bootstrap.v1', events, base, sounds,
      // 解码器与事件文件此时可能还没上传；站内播放只用上面三项。
      permanentDecoderUrl: '', eventsRef: '', baseAudioRef: base.ref,
      soundsMapRef: `ar://${soundSet.manifest.arTxId}`,
    };
  } catch (error) {
    console.error('[score-source] processing playback unavailable:', error);
    return null;
  }
}
