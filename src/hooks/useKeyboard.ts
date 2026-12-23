'use client';

import { useEffect, useRef, useState } from 'react';
import { createHeldKeys, dialogHoldsKeyboard, focusKindOf, playableKey, soundKeyOf } from './keyboard/key-policy';

interface UseKeyboardReturn {
  /** 当前正在按住的键（a-z、3-8、space） */
  pressedKeys: Set<string>;
}

interface UseKeyboardOptions {
  /** 按键按下时的回调 */
  onKeyDown?: (key: string) => void;
  /** 按键抬起时的回调 */
  onKeyUp?: (key: string) => void;
  /** 是否启用（默认 true） */
  enabled?: boolean;
}

/**
 * 键盘输入 hook — 监听 a-z、3-8 和空格键，过滤重复 keydown。
 * 组合键、输入框和弹窗里的按键不演奏；焦点在按钮上时字母仍可演奏，空格留给按钮。
 * 窗口失焦、页面隐藏、停用或卸载时，对每个还按着的键补一次抬起，避免卡键和录音时长失真。
 */
export function useKeyboard(options: UseKeyboardOptions = {}): UseKeyboardReturn {
  const { onKeyDown, onKeyUp, enabled = true } = options;
  const [pressedKeys, setPressedKeys] = useState<Set<string>>(new Set());
  const onKeyDownRef = useRef(onKeyDown);
  const onKeyUpRef = useRef(onKeyUp);
  useEffect(() => { onKeyDownRef.current = onKeyDown; }, [onKeyDown]);
  useEffect(() => { onKeyUpRef.current = onKeyUp; }, [onKeyUp]);

  useEffect(() => {
    if (!enabled) return;
    const held = createHeldKeys();
    const handleKeyDown = (e: KeyboardEvent) => {
      const key = playableKey(e, focusKindOf(e.target), dialogHoldsKeyboard(e.target));
      if (!key) return;
      if (key === 'space') e.preventDefault(); // 普通页面上避免空格滚屏
      if (!held.press(key)) return;
      setPressedKeys(held.snapshot());
      onKeyDownRef.current?.(key);
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      const key = soundKeyOf(e.code);
      if (!key || !held.release(key)) return;
      setPressedKeys(held.snapshot());
      onKeyUpRef.current?.(key);
    };
    const releaseAll = () => {
      const keys = held.releaseAll();
      if (keys.length === 0) return;
      setPressedKeys(held.snapshot());
      keys.forEach((key) => onKeyUpRef.current?.(key));
    };
    const onVisibility = () => { if (document.hidden) releaseAll(); };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', releaseAll);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', releaseAll);
      document.removeEventListener('visibilitychange', onVisibility);
      releaseAll();
    };
  }, [enabled]);

  return { pressedKeys };
}
