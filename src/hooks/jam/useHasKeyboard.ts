'use client';

import { useEffect, useState } from 'react';

const DESKTOP = '(hover: hover) and (pointer: fine)';

/** 看输入设备而不是屏幕宽度：窄窗口的电脑能合奏；平板接了键盘，按第一个键后也能。null = 还没判断。 */
export function useHasKeyboard(): boolean | null {
  const [desktop, setDesktop] = useState<boolean | null>(null);
  const [typed, setTyped] = useState(false);

  useEffect(() => {
    const query = window.matchMedia(DESKTOP);
    const sync = () => setDesktop(query.matches);
    sync();
    query.addEventListener('change', sync);
    return () => query.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    if (desktop !== false || typed) return;
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      // 手机软键盘填登录信息不算
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(target?.tagName ?? '')) return;
      if (/^(?:Key[A-Z]|Digit[3-8]|Space)$/.test(event.code)) setTyped(true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [desktop, typed]);

  return desktop === null ? null : desktop || typed;
}
