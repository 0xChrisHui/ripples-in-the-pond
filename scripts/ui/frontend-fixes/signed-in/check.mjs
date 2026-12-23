// 伪装已登录，逐页截图登录后的界面与唱片各状态。所有 /api 由假数据回答，写请求不出浏览器。
// 用法：node check.mjs <输出目录> <desktop|mobile> <me|orders|score|live>
// CHECK_ORIGIN 默认 3130（连假数据库的站点）；live 只看 1 号唱片的真实永久内容，用 3000。
import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { answer, fakeCredential, MATERIAL, materialPath, SCORES, SELF_MINT, selfMintPath } from './fixtures.mjs';

const [output, view = 'desktop', part = 'me'] = process.argv.slice(2);
const mobile = view === 'mobile', live = part === 'live';
const origin = process.env.CHECK_ORIGIN ?? `http://localhost:${live ? 3000 : 3130}`;
const port = 9400 + ['me', 'orders', 'score', 'live'].indexOf(part) * 2 + Number(mobile);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
await mkdir(output, { recursive: true });
const browser = spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', ['--headless=new', `--remote-debugging-port=${port}`,
  '--no-first-run', '--mute-audio', '--proxy-server=127.0.0.1:7897', '--proxy-bypass-list=127.0.0.1;localhost',
  '--autoplay-policy=no-user-gesture-required', `--user-data-dir=${await mkdtemp(join(tmpdir(), 'pond-p29-'))}`, 'about:blank'], { stdio: 'ignore' });
let target;
for (let i = 0; i < 80 && !target; i++) { await sleep(250);
  target = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json()).then((l) => l.find((t) => t.type === 'page')).catch(() => null); }
const socket = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve) => { socket.onopen = resolve; });
let id = 0, mode = 'full';
const waiting = new Map(), errors = [], unknown = new Set(), stopped = new Set(), report = [];
const send = (method, params = {}) => new Promise((resolve) => { waiting.set(++id, resolve); socket.send(JSON.stringify({ id, method, params })); });
function route({ requestId, request }) {
  const url = new URL(request.url), local = url.origin === origin, api = local && url.pathname.startsWith('/api/');
  const known = api ? answer(request.method, url.pathname, mode) : null;
  if (known) return send('Fetch.fulfillRequest', { requestId, responseCode: known[0],
    responseHeaders: [{ name: 'content-type', value: 'application/json' }], body: Buffer.from(JSON.stringify(known[1])).toString('base64') });
  const read = ['GET', 'HEAD', 'OPTIONS'].includes(request.method);
  if (api && url.pathname !== '/api/sounds') { // 不放行：真服务器回 401 会清掉假登录
    unknown.add(`${request.method} ${url.pathname}`);
    return send('Fetch.fulfillRequest', { requestId, responseCode: 503, body: Buffer.from('{}').toString('base64') });
  }
  if ((local && !read) || /umami/.test(request.url)) { stopped.add(`${request.method} ${url.pathname}`); return send('Fetch.failRequest', { requestId, errorReason: 'BlockedByClient' }); }
  return send('Fetch.continueRequest', { requestId });
}
socket.onmessage = ({ data }) => { const m = JSON.parse(data);
  if (m.id) { waiting.get(m.id)?.(m.result ?? m); waiting.delete(m.id); return; }
  if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description?.slice(0, 260));
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 260));
  if (m.method === 'Fetch.requestPaused') void route(m.params); };
for (const domain of ['Page', 'Runtime', 'Network']) await send(`${domain}.enable`);
await send('Fetch.enable', { patterns: [{ urlPattern: '*' }] });
await send('Emulation.setDeviceMetricsOverride', mobile ? { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }
  : { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
if (mobile) await send('Emulation.setTouchEmulationEnabled', { enabled: true });
await send('Page.addScriptToEvaluateOnNewDocument', { source: `try { if (location.origin === ${JSON.stringify(origin)}) {
  const cached = Object.keys(localStorage).filter((k) => /archive|nft/i.test(k)); cached.forEach((k) => localStorage.removeItem(k));
  localStorage.setItem('ripples_auth_jwt', ${JSON.stringify(fakeCredential)}); } } catch {}` });
const evaluate = async (expression) => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result?.value;
const language = (value) => send('Network.setCookie', { url: origin, name: 'locale', value });
/** full 截整页；先等到指定内容出现，再截图，避免把“还没加载完”当成结果。 */
async function look(name, path, { ready = 'main', full = false, wait = 900, act } = {}) {
  errors.length = 0;
  await send('Page.navigate', { url: origin + path });
  let found = false;
  for (let i = 0; i < 60 && !found; i++) { await sleep(250); found = await evaluate(`Boolean(document.querySelector(${JSON.stringify(ready)}))`); }
  await sleep(wait);
  const acted = act ? await evaluate(act) : undefined;
  if (act) await sleep(1500);
  const size = await evaluate('({ w: innerWidth, sw: document.documentElement.scrollWidth, h: document.documentElement.scrollHeight })');
  const clip = full ? { captureBeyondViewport: true, clip: { x: 0, y: 0, width: size.w, height: Math.min(size.h, 4000), scale: 1 } } : {};
  const image = await send('Page.captureScreenshot', { format: 'jpeg', quality: 75, ...clip });
  await writeFile(join(output, `${view}-${name}.jpg`), Buffer.from(image.data, 'base64'));
  const cut = await evaluate(`[...document.querySelectorAll('main *, [role=dialog] *')].filter((n) => { const r = n.getBoundingClientRect(), s = getComputedStyle(n);
    return n.childElementCount === 0 && n.textContent.trim() && r.width > 1 && s.visibility !== 'hidden'
      && (r.right > innerWidth + 1 || r.left < -1 || (n.scrollWidth > n.clientWidth + 1 && s.overflowX === 'hidden')); }).slice(0, 6).map((n) => n.textContent.trim().slice(0, 50))`);
  // 顶栏返回与页内返回不能叠在一起
  const overlap = await evaluate(`(() => { const a = document.querySelector('.pond-global-header__home'), b = document.querySelector('.material-header a'); if (!a || !b) return null;
    const x = a.getBoundingClientRect(), y = b.getBoundingClientRect(); return x.left < y.right && y.left < x.right && x.top < y.bottom && y.top < x.bottom; })()`);
  if (overlap) errors.push('返回链接重叠');
  report.push({ name, found, acted, overflow: size.sw - size.w, height: size.h, cut, errors: [...new Set(errors)] });
}
const archive = '[data-archive-prepared="true"]';
try {
  if (part === 'me') {
    await look('me-full', '/me', { ready: archive, full: true });
    mode = 'empty'; await look('me-empty', '/me', { ready: archive, full: true });
    mode = 'error'; await look('me-error', '/me', { ready: archive, full: true });
    mode = 'full'; await language('en'); await look('me-full-en', '/me', { ready: archive, full: true });
    mode = 'error'; await look('me-error-en', '/me', { ready: archive, full: true });
  } else if (part === 'orders') {
    for (const status of SELF_MINT) await look(`mint-${status}`, selfMintPath(status), { ready: '.self-mint-status__checked', wait: 1800 });
    await look('orders', '/me/material', { ready: '.material-mint li', full: true });
    for (const status of MATERIAL) await look(`order-${status}`, materialPath(status), { ready: '.material-mint', full: true, wait: 2000 });
    await language('en');
    for (const status of ['ready_to_sign', 'manual_review']) await look(`mint-${status}-en`, selfMintPath(status), { ready: '.self-mint-status__checked', wait: 1800 });
    await look('order-unknown-en', materialPath('unknown'), { ready: '.material-mint', full: true, wait: 2000 });
    mode = 'expired'; await look('mint-signed-out-en', selfMintPath('submitted'), { ready: '.self-mint-status__sheet .self-mint-status__notice', wait: 1800 });
    await language('zh'); await look('mint-signed-out', selfMintPath('submitted'), { ready: '.self-mint-status__sheet .self-mint-status__notice', wait: 1800,
      act: `document.querySelector('.self-mint-status__actions button')?.click()` });
  } else if (part === 'score') {
    for (const [name, { id: scoreId }] of Object.entries(SCORES)) await look(`score-${name}`, `/score/${scoreId}`, { ready: '[data-score-state="processing"], [data-score-state="failed"]', full: true, wait: 2000 });
    await language('en');
    for (const [name, { id: scoreId }] of Object.entries(SCORES)) await look(`score-${name}-en`, `/score/${scoreId}`, { ready: '[data-score-state="processing"], [data-score-state="failed"]', full: true, wait: 2000 });
  } else {
    const ready = '[data-score-state="ready"]';
    await look('score1', '/score/1', { ready, full: true, wait: 3000 });
    await look('score1-details', '/score/1', { ready, full: true, wait: 1500, act: `document.querySelectorAll('details').forEach((n) => { n.open = true; }), document.querySelectorAll('details').length` });
    await look('score1-playing', '/score/1', { ready, wait: 2500, act: `(async () => { const b = [...document.querySelectorAll('main button')].find((n) => /播放/.test((n.getAttribute('aria-label') ?? '') + n.textContent)); b?.click();
      for (let i = 0; i < 80; i++) { await new Promise((r) => setTimeout(r, 250)); if (/0:0[2-9]/.test(document.body.innerText)) break; } return b?.getAttribute('aria-label') + ' | ' + (document.body.innerText.match(/\\d:\\d\\d/g) ?? []).join(' '); })()` });
    await language('en'); await look('score1-en', '/score/1', { ready, full: true, wait: 1500 });
  }
} finally {
  await writeFile(join(output, `${view}-${part}.json`), JSON.stringify({ report, unknown: [...unknown], stopped: [...stopped] }, null, 2));
  void send('Browser.close'); setTimeout(() => { browser.kill(); process.exit(); }, 1200);
}
for (const r of report) console.log(r.found ? 'ok ' : 'NOT-FOUND', r.name, '| x', r.overflow, '| h', r.height, r.acted ?? '', '| 截断', JSON.stringify(r.cut), '| err', r.errors.join(' ## '));
console.log('没准备的接口', [...unknown], '拦下', [...stopped]);
