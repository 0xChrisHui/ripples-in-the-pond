'use client';

import { useState, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { useHasKeyboard } from '@/src/hooks/jam/useHasKeyboard';
import { useJamSession } from '@/src/hooks/jam/useJamSession';

type Props = {
  p9Enabled: boolean;
  enabled: boolean;
  /** 正在放或已经听过音乐：玩法说明淡出 */
  introDone: boolean;
  /** /lens 有自己的说明面板，只在录音快存不下时才出提示 */
  quiet?: boolean;
};

/** 首页合奏与操作提示。提示只供阅读，永远不接管指针，不挡下面的球。 */
export default function HomeJam(props: Props) {
  const hasKeyboard = useHasKeyboard();
  if (hasKeyboard === null) return null;
  return hasKeyboard ? <KeyboardJam {...props} /> : <TouchHint {...props} />;
}

/** show 变化时淡入淡出；几条提示叠在同一格里，换字时不跳动。 */
function Hint({ children, role, show = true }: { children: ReactNode; role?: 'status' | 'alert'; show?: boolean }) {
  return (
    <p role={role} data-home-hint={show ? 'shown' : 'hidden'}
      className={`max-w-[34rem] text-balance text-center text-[13px] leading-relaxed text-white/70 transition-[opacity,translate,visibility] duration-[900ms] ease-out [grid-area:1/1] [text-shadow:0_1px_10px_rgb(0_0_0/75%)] motion-reduce:transition-none ${show ? '' : 'invisible translate-y-2 opacity-0'}`}>
      {children}
    </p>
  );
}

function TouchHint({ quiet, introDone }: Props) {
  const t = useTranslations('jam.home');
  return quiet ? null : <Hint show={!introDone}>{t('touch')}</Hint>;
}

function KeyboardJam({ p9Enabled, enabled, introDone, quiet }: Props) {
  const t = useTranslations('jam.home');
  const { ready, recording, pressedKeys, room } = useJamSession({ p9Enabled, enabled });
  // 放歌就开始录，但真按下琴键才提示，只听歌的人不受打扰
  const [jammed, setJammed] = useState(false);
  if (recording && !jammed && pressedKeys.size > 0) setJammed(true);
  if (!recording && jammed) setJammed(false);

  if (room !== 'ok') return <Hint role="alert">{t(room === 'near' ? 'nearLimit' : 'overLimit')}</Hint>;
  if (quiet) return null;
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="flex min-h-[24px] flex-wrap justify-center gap-1.5" aria-hidden="true">
        {Array.from(pressedKeys).map((key) => (
          <span key={key} className="rounded-md bg-white/15 px-2 py-0.5 font-mono text-xs text-white/80">
            {key.toUpperCase()}
          </span>
        ))}
      </div>
      <div className="grid justify-items-center">
        <Hint show={!introDone}>{t(ready ? 'idle' : 'soundsLoading')}</Hint>
        <Hint role="status" show={jammed}>
          <span className="mr-1.5 text-red-400/80" aria-hidden="true">●</span>{t('recording')}
        </Hint>
      </div>
    </div>
  );
}
