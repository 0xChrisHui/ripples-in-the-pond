import assert from 'node:assert/strict';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openTracksBrowser } from '../../ui/tracks-pond/browser.mjs';

export const origin = process.env.P26_SITE ?? 'http://127.0.0.1:3127';
assert.match(origin, /^http:\/\/127\.0\.0\.1:\d+$/);
export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function openBrowser() {
  const cwd = process.cwd();
  process.chdir(await mkdtemp(join(tmpdir(), 'pond-p26-edge-')));
  let cdp;
  try {
    cdp = await openTracksBrowser(origin, {
      port: Number(process.env.P26_CDP_PORT ?? 9335),
      startupMs: 25_000,
      flags: process.env.P26_ALLOW_HEADLESS_AUTOPLAY === '1' ? ['--autoplay-policy=no-user-gesture-required'] : [],
    });
  }
  finally { process.chdir(cwd); }
  const { send, evaluate } = cdp;
  for (const method of ['Page.enable', 'Runtime.enable', 'Network.enable']) await send(method);
  // 保持外部分享站、远程统计、公开 RPC 和媒体网关在测试浏览器边界之外。
  await send('Network.setBlockedURLs', { urls: ['https://*', 'http://localhost:*'] });
  const viewport = (width, height, mobile=false) => send('Emulation.setDeviceMetricsOverride',
    { width, height, deviceScaleFactor: 1, mobile });
  await viewport(1440, 900);
  const navigate = async (path) => {
    const response = await send('Page.navigate', { url: origin + path }, 140_000);
    assert.equal(response.errorText, undefined);
    await send('Page.bringToFront');
  };
  const waitFor = async (expression, timeout = 30_000) => {
    const end = Date.now() + timeout;
    while (Date.now() < end) {
      if (await evaluate(`!!(${expression})`).catch(() => false)) return;
      await sleep(140);
    }
    throw Error(`页面等待超时：${expression}`);
  };
  const click = async (expression) => {
    await waitFor(expression);
    const res = await send('Runtime.evaluate', {
      expression: `(() => { const node=${expression}; if(!node || node.disabled) return false;
        node.focus(); node.click(); return true; })()`,
      returnByValue: true, userGesture: true,
    });
    assert.equal(res.result.value, true, expression);
  };
  const press = async (key, code, vk, modifiers = 0) => {
    for (const type of ['keyDown','keyUp']) await send('Input.dispatchKeyEvent',
      { type, key, code, windowsVirtualKeyCode: vk, modifiers });
  };
  const shot = async (filename) => {
    if (!process.env.P26_EVIDENCE) return;
    const { data } = await send('Page.captureScreenshot', { format:'png' });
    await writeFile(`${process.env.P26_EVIDENCE}/${filename}`, Buffer.from(data,'base64'));
  };
  return { ...cdp, navigate, viewport, waitFor, click, press, shot };
}
