'use client';

import { useEffect, useState } from 'react';
import { useScorePlayback } from '@/src/features/score-playback/use-score-playback';
import type { ScorePlaybackBootstrap } from '@/src/features/score-playback/types';
import ScoreRecordAnchor from '../ScoreRecordAnchor';

type Props = {
  title: string;
  coverUrl: string;
  bootstrap: ScorePlaybackBootstrap;
  /** 正在播放或等待播放时，父页面暂停状态轮询，避免页面切换打断声音。 */
  onListeningChange: (listening: boolean) => void;
};

/** 制作中页面的唱片：只出声，不挂池塘场景。 */
export default function LifecyclePlayer({ title, coverUrl, bootstrap: latest, onListeningChange }: Props) {
  // 状态刷新每次带来内容相同的新对象；固定首份，否则播放引擎会被反复重建。
  const [bootstrap, setBootstrap] = useState(latest);
  const playback = useScorePlayback(bootstrap);
  // 只有出错后才换成刷新带来的新对象，让引擎重置、可以再试。
  if (playback.state === 'error' && bootstrap !== latest) setBootstrap(latest);

  const listening = playback.state === 'playing' || playback.playRequested;
  useEffect(() => {
    onListeningChange(listening);
    return () => onListeningChange(false);
  }, [listening, onListeningChange]);

  return <ScoreRecordAnchor title={title} coverUrl={coverUrl} playback={playback} />;
}
