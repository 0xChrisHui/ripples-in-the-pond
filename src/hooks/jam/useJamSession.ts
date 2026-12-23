'use client';

import { useCallback, useState } from 'react';
import { saveDraft } from '@/src/lib/draft-store';
import { triggerP9Effect } from '@/src/components/pond-gl-test3/p9/runtime/p9-state';
import { useJam } from '../useJam';
import { useKeyboard } from '../useKeyboard';
import { useRecorder, type RecordingResult } from '../useRecorder';
import { recordingRoom, type RecordingRoom } from './draft-size';

export const DRAFT_SAVED_EVENT = 'jam:draft-saved';
export const DRAFT_TOO_LONG_EVENT = 'jam:draft-too-long';
export const DRAFT_FAILED_EVENT = 'jam:draft-failed';

/** 首页合奏：键盘发声、随原曲录制、结束后存到本机，并报告离大小上限还有多远。 */
export function useJamSession({ p9Enabled, enabled }: { p9Enabled: boolean; enabled: boolean }) {
  const { ready, playSound } = useJam();
  const [room, setRoom] = useState<RecordingRoom>('ok');

  const handleComplete = useCallback((result: RecordingResult) => {
    if (result.events.length === 0) return;
    const draft = { trackId: result.trackId, eventsData: result.events, createdAt: new Date().toISOString() };
    try {
      saveDraft(draft);
    } catch (error) {
      console.error('[jam] 演奏没能写入本机存储', error);
      window.dispatchEvent(new CustomEvent(DRAFT_FAILED_EVENT));
      return;
    }
    const tooLong = recordingRoom(JSON.stringify(result.events).length) === 'over';
    window.dispatchEvent(new CustomEvent(tooLong ? DRAFT_TOO_LONG_EVENT : DRAFT_SAVED_EVENT));
  }, []);

  const { recording, recordKeyDown, recordKeyUp } = useRecorder({
    onComplete: handleComplete,
    onSize: (bytes) => setRoom(recordingRoom(bytes)),
  });
  const { pressedKeys } = useKeyboard({
    enabled: ready && enabled,
    onKeyDown: (key) => {
      if (p9Enabled) triggerP9Effect(key);
      playSound(key);
      recordKeyDown(key);
    },
    onKeyUp: recordKeyUp,
  });

  return { ready, recording, pressedKeys, room: recording ? room : 'ok' as RecordingRoom };
}
