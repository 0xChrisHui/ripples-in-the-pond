// P29 本地只读目验：匿名打开构建后的站点，拦截所有写请求与统计脚本。
// 用法：node scripts/ui/frontend-fixes/browser-check.mjs <输出目录> [desktop|mobile]
import { spawn } from 'node:child_process';
import { mkdir, writeFile, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [output, mode = 'desktop'] = process.argv.slice(2);
const origin = process.env.CHECK_ORIGIN ?? 'http://127.0.0.1:3129';
const mobile = mode === 'mobile';
const port = mobile ? 9339 : 9338;
const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
await mkdir(output, { recursive: true });
const browser = spawn(edge, ['--headless=new', `--remote-debugging-port=${port}`, '--no-first-run', '--mute-audio',
  '--proxy-server=127.0.0.1:7897', '--proxy-bypass-list=127.0.0.1;localhost', '--autoplay-policy=no-user-gesture-required',
  `--user-data-dir=${await mkdtemp(join(tmpdir(), 'pond-p29-'))}`, 'about:blank'], { stdio: 'ignore' });
let target;
for (let i = 0; i < 60 && !target; i++) {
  await sleep(250);
  target = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json()).then((l) => l.find((t) => t.type === 'page')).catch(() => null);
}
const socket = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve) => { socket.onopen = resolve; });
let id = 0;
const waiting = new Map(), errors = [], blocked = [];
const send = (method, params = {}) => new Promise((resolve) => { waiting.set(++id, resolve); socket.send(JSON.stringify({ id, method, params })); });
socket.onmessage = ({ data }) => {
  const m = JSON.parse(data);
  if (m.id) { waiting.get(m.id)?.(m.result ?? m); waiting.delete(m.id); return; }
  if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description?.slice(0, 300));
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 300));
  if (m.method === 'Fetch.requestPaused') {
    const { requestId, request } = m.params;
    const write = request.url.startsWith(origin) && !['GET', 'HEAD', 'OPTIONS'].includes(request.method);
    if (write || /umami/.test(request.url)) { blocked.push(`${request.method} ${request.url}`); void send('Fetch.failRequest', { requestId, errorReason: 'BlockedByClient' }); }
    else void send('Fetch.continueRequest', { requestId });
  }
};
for (const domain of ['Page', 'Runtime', 'Network']) await send(`${domain}.enable`);
await send('Fetch.enable', { patterns: [{ urlPattern: '*' }] });
await send('Emulation.setDeviceMetricsOverride', mobile ? { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }
  : { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
if (mobile) await send('Emulation.setTouchEmulationEnabled', { enabled: true });
const evaluate = async (expression) => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result?.value;
const shot = async (name) => writeFile(join(output, `${mode}-${name}.jpg`),
  Buffer.from((await send('Page.captureScreenshot', { format: 'jpeg', quality: 72 })).data, 'base64'));
const report = {};
const scorePath = process.env.CHECK_SCORE ?? '/score/1';
const english = () => send('Network.setCookie', { url: origin, name: 'locale', value: 'en' });
const key = async (k, code, modifiers = 0) => {
  for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key: k, code: `Key${code}`, windowsVirtualKeyCode: code.charCodeAt(0), modifiers });
};
/** 点球播放 → 合奏一声 → 切到艺术家页确认不断播 → 回首页；再看唱片页。 */
async function playScenario() {
  await visit('play-home', '/', 9000);
  const hints = `[...document.querySelectorAll('[data-home-hint]')].map((n) => n.textContent.slice(0, 14) + ':' + n.dataset.homeHint + ':' + Number(getComputedStyle(n).opacity).toFixed(2)).join(' / ')`;
  const steps = report['play-home'].hints = { before: await evaluate(hints) };
  // 电脑忙时球出现得晚：等到能点再点，点空了这一轮就不算数
  for (let i = 0; i < 40 && !report['play-home'].clicked; i++) {
    report['play-home'].clicked = await evaluate(`(() => { const b = [...document.querySelectorAll('button[aria-label]')]
      .find((n) => /播放|原曲/.test(n.getAttribute('aria-label')) && n.getBoundingClientRect().width > 0); b?.click(); return b?.getAttribute('aria-label') ?? ''; })()`);
    if (!report['play-home'].clicked) await sleep(500);
  }
  if (!report['play-home'].clicked) throw new Error('没有找到可以点的球');
  for (let i = 0; i < 40 && !steps.fading; i++) {
    const now = await evaluate(hints);
    if (/hidden:0\.[1-9]/.test(now)) steps.fading = now;
    await sleep(60);
  }
  for (let i = 0; i < 100 && !(await evaluate(`Boolean(document.querySelector('.bottom-player-shell[data-playing="true"]'))`)); i++) await sleep(100);
  await sleep(4000);
  steps.listening = await evaluate(hints);
  await shot('play-listening');
  await key('c', 'C', 2);
  await key('a', 'A');
  await sleep(1200);
  steps.jamming = await evaluate(hints);
  await shot('play-started');
  const bar = `document.querySelector('.bottom-player')?.innerText.replace(/\\s+/g, ' ')`;
  report['play-home'].bar = await evaluate(bar);
  await evaluate(`[...document.querySelectorAll('a')].find((n) => n.getAttribute('href') === '/artist')?.click()`);
  await sleep(3500);
  await shot('play-artist');
  report['play-home'].artist = await evaluate(`location.pathname + ' | ' + (${bar})`);
  await evaluate(`document.querySelector('.bottom-player__actions button:last-child')?.click()`);
  await evaluate(`[...document.querySelectorAll('a')].find((n) => n.getAttribute('href') === '/')?.click()`);
  await sleep(4000);
  steps.backAfterStop = await evaluate(hints);
  await shot('play-stopped');
  console.log(JSON.stringify(steps));
  report['play-home'].errors = [...new Set(errors)];
  if (process.env.CHECK_SCORE === 'skip') return;
  await visit('score-zh', scorePath, 14000);
  await english();
  await visit('score-en', scorePath, 9000);
}
async function visit(name, path, wait = 5000) {
  errors.length = 0;
  await send('Page.navigate', { url: origin + path });
  await sleep(wait);
  await shot(name);
  report[name] = await evaluate(`({ title: document.title, lang: document.documentElement.lang,
    overflowX: document.documentElement.scrollWidth - innerWidth, extraY: document.documentElement.scrollHeight - innerHeight,
    text: document.body.innerText.replace(/\\s+/g, ' ').slice(0, 420) })`);
  report[name].errors = [...new Set(errors)];
}
try {
  if (process.env.CHECK_PLAY === '1') await playScenario();
  else {
    await visit('home-zh', '/', 9000);
    await visit('tracks-zh', '/tracks');
    await visit('me-zh', '/me');
    await visit('missing-zh', '/no-such-page', 2500);
    await visit('score-zh', scorePath, 14000);
    await english();
    await visit('home-en', '/', 7000);
    await visit('lens-en', '/lens', 6000);
    await visit('artist-en', '/artist', 4000);
    await visit('score-en', scorePath, 9000);
  }
  report.blocked = blocked;
} finally {
  await writeFile(join(output, `${mode}.json`), JSON.stringify(report, null, 2));
  void send('Browser.close');
  setTimeout(() => browser.kill(), 1500);
}
for (const [name, r] of Object.entries(report)) if (name !== 'blocked') console.log(name, '|', r.title, '|', r.lang, '| x', r.overflowX, 'y', r.extraY, '| err', r.errors.length, r.errors[0] ?? '');
console.log('blocked', blocked.length);
