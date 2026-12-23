import type { SaveScoreRequest } from '@/src/types/jam';

/** 与服务端 /api/score/save 的上限一致（100KB）。 */
export const DRAFT_BODY_LIMIT = 100 * 1024;
/** 事件之外的字段：编号、曲目、时间，留足余量。 */
const BODY_OVERHEAD = 400;
const NEAR_RATIO = 0.85;

export type RecordingRoom = 'ok' | 'near' | 'over';

/** 录制时按已记下的音符估算离上限还有多远。 */
export function recordingRoom(eventsBytes: number): RecordingRoom {
  const total = eventsBytes + BODY_OVERHEAD;
  if (total > DRAFT_BODY_LIMIT) return 'over';
  return total >= DRAFT_BODY_LIMIT * NEAR_RATIO ? 'near' : 'ok';
}

export function draftBodyBytes(body: SaveScoreRequest): number {
  return new TextEncoder().encode(JSON.stringify(body)).length;
}

export function draftTooLarge(body: SaveScoreRequest): boolean {
  return draftBodyBytes(body) > DRAFT_BODY_LIMIT;
}
