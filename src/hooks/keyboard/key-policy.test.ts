import assert from 'node:assert/strict';
import test from 'node:test';
import { createHeldKeys, dialogHoldsKeyboard, focusKindOf, playableKey } from './key-policy';

test('组合键、自动重复和输入法组字都不演奏', () => {
  assert.equal(playableKey({ code: 'KeyC' }, 'none', false), 'c');
  for (const extra of [{ ctrlKey: true }, { metaKey: true }, { altKey: true }, { repeat: true }, { isComposing: true }]) {
    assert.equal(playableKey({ code: 'KeyC', ...extra }, 'none', false), null);
  }
});

test('按钮上字母可演奏，空格和回车留给按钮；输入框和弹窗不抢键', () => {
  assert.equal(playableKey({ code: 'KeyA' }, 'control', false), 'a');
  assert.equal(playableKey({ code: 'Digit3' }, 'control', false), '3');
  assert.equal(playableKey({ code: 'Space' }, 'control', false), null);
  assert.equal(playableKey({ code: 'Enter' }, 'control', false), null);
  assert.equal(playableKey({ code: 'Space' }, 'none', false), 'space');
  assert.equal(playableKey({ code: 'KeyA' }, 'text', false), null);
  assert.equal(playableKey({ code: 'KeyA' }, 'none', true), null);
});

test('松开只认按下过的键；失焦一次全部释放且只释放一次', () => {
  const held = createHeldKeys();
  assert.equal(held.press('a'), true); assert.equal(held.press('a'), false);
  held.press('b');
  assert.equal(held.release('z'), false);
  assert.deepEqual(held.releaseAll(), ['a', 'b']);
  assert.deepEqual(held.releaseAll(), []);
  assert.equal(held.release('a'), false, '失焦后迟到的抬起不重复上报');
});

test('焦点类型与弹窗判断：已离开页面里没关的弹窗不锁键盘', () => {
  class FakeElement {
    constructor(private readonly matches: string[], private readonly rects = 1) {}
    closest(selector: string) { return this.matches.some((item) => selector.split(', ').includes(item)) ? this : null; }
    getClientRects() { return { length: this.rects }; }
  }
  let dialogs: FakeElement[] = [];
  const saved = { Element: globalThis.Element, document: globalThis.document };
  Object.assign(globalThis, { Element: FakeElement, document: { querySelectorAll: () => dialogs } });
  const target = (...matches: string[]) => new FakeElement(matches) as unknown as EventTarget;
  try {
    assert.equal(focusKindOf(target('button')), 'control');
    assert.equal(focusKindOf(target('textarea')), 'text');
    assert.equal(focusKindOf(target()), 'none');
    assert.equal(focusKindOf(null), 'none');
    assert.equal(dialogHoldsKeyboard(target()), false);
    assert.equal(dialogHoldsKeyboard(target('[role="dialog"]')), true);
    dialogs = [new FakeElement([])]; assert.equal(dialogHoldsKeyboard(target()), true);
    dialogs = [new FakeElement(['[inert]']), new FakeElement([], 0)]; assert.equal(dialogHoldsKeyboard(target()), false);
  } finally { Object.assign(globalThis, saved); }
});
