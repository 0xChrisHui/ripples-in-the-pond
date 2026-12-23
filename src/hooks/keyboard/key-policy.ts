import { isSoundKey } from '@/src/lib/sound-set';

/** 焦点落在哪类元素上：text=正在输入，control=自带空格/回车操作的控件，none=普通页面。 */
export type FocusKind = 'text' | 'control' | 'none';

export interface KeyInput {
  code: string;
  repeat?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  isComposing?: boolean;
}

/** 物理键位 → 音效键；与输入法和大小写无关。 */
export function soundKeyOf(code: string): string | null {
  let candidate = '';
  if (code === 'Space') candidate = 'space';
  else if (/^Key[A-Z]$/.test(code)) candidate = code.slice(3).toLowerCase();
  else if (/^(?:Digit|Numpad)[0-9]$/.test(code)) candidate = code.at(-1) ?? '';
  return isSoundKey(candidate) ? candidate : null;
}

/** 这次按下能否演奏；返回音效键，不能则 null（不发声、也不拦截浏览器默认行为）。 */
export function playableKey(input: KeyInput, focus: FocusKind, dialogOpen: boolean): string | null {
  if (input.repeat || input.isComposing || input.ctrlKey || input.metaKey || input.altKey) return null;
  if (dialogOpen || focus === 'text') return null;
  const key = soundKeyOf(input.code);
  // 空格是按钮、链接等控件的操作键，必须原样留给它们；回车本来就不是音效键。
  return key === 'space' && focus === 'control' ? null : key;
}

const TEXT_TARGET = 'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"], [role="combobox"], [role="listbox"]';
const CONTROL_TARGET = 'button, a[href], summary, audio, video, [role="button"], [role="link"], [role="switch"], [role="checkbox"], [role="slider"], [role="tab"], [role="menuitem"]';
const OPEN_DIALOG = 'dialog[open], [aria-modal="true"], [role="dialog"], [role="alertdialog"]';
const OPEN_MODAL = 'dialog[open], [aria-modal="true"]';

export function focusKindOf(target: EventTarget | null): FocusKind {
  if (!(target instanceof Element)) return 'none';
  if (target.closest(TEXT_TARGET)) return 'text';
  return target.closest(CONTROL_TARGET) ? 'control' : 'none';
}

/** 模态弹窗打开时整页不演奏；非模态的只在焦点位于其中时让出键盘。 */
export function dialogHoldsKeyboard(target: EventTarget | null): boolean {
  if (target instanceof Element && target.closest(OPEN_DIALOG)) return true;
  // 离开的页面保持挂载但标为 inert，里面没关的弹窗不能锁住当前页的键盘。
  return [...document.querySelectorAll(OPEN_MODAL)]
    .some((dialog) => !dialog.closest('[inert]') && dialog.getClientRects().length > 0);
}

/** 记录按下的键；松开只认确实按下过的，失焦时可一次全部释放。 */
export function createHeldKeys() {
  const held = new Set<string>();
  return {
    press(key: string): boolean {
      if (held.has(key)) return false;
      held.add(key);
      return true;
    },
    release: (key: string): boolean => held.delete(key),
    releaseAll(): string[] {
      const keys = [...held];
      held.clear();
      return keys;
    },
    snapshot: (): Set<string> => new Set(held),
  };
}
