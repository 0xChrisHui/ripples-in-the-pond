import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { openBrowser, origin, sleep } from './shared.mjs';

const fixture = JSON.parse(await readFile(process.env.P26_LOCAL_DATA, 'utf8'));
const auth = { Authorization: 'Bearer ' + fixture.token, 'Content-Type': 'application/json' };
const tokenId = fixture.tokenId ?? 262601;
assert.ok(Number.isSafeInteger(tokenId));
const orderPath = '/api/self-mint/order/' + fixture.order + '?walletAddress=' + fixture.wallet;
const orderDetails = async () => {
  const result = await fetch(origin + orderPath, { headers: auth, signal: AbortSignal.timeout(30_000) });
  assert.equal(result.status, 200);
  return result.json();
};
const rpc = async (method, params=[]) => {
  const res = await fetch('http://127.0.0.1:55430', { method:'POST',
    headers: { 'Content-Type':'application/json' }, body: JSON.stringify({jsonrpc:'2.0',id:1,method,params}) });
  const packet = await res.json();
  assert.equal(packet.error, undefined);
  return packet.result;
};
assert.equal(await rpc('eth_chainId'), '0xaa36a7', '广播只允许此次本地 Anvil');
const browser = await openBrowser();
const {navigate, waitFor, evaluate, click, press, shot} = browser;
const trigger = 'document.querySelector("article[data-status=ready_to_sign] button.me-archive-row__action")';
const dialog = 'document.querySelector(".self-mint-status__sheet")';
const textButton = (label) => `[...${dialog}.querySelectorAll('button')].find(x=>x.textContent.includes(${JSON.stringify(label)}))`;
try {
  await navigate('/me');
  await waitFor(trigger, 80_000);
  await click(trigger);
  await waitFor(`${dialog} && document.activeElement===${dialog}`);
  await press('Tab','Tab',9);
  await waitFor('document.activeElement.matches(".self-mint-status__close")');
  await press('Tab','Tab',9,8);
  await waitFor(`document.activeElement===Array.from(${dialog}.querySelectorAll('button:not([disabled])')).at(-1)`);
  await press('Tab','Tab',9);
  await waitFor('document.activeElement.matches(".self-mint-status__close")');
  await press('Escape','Escape',27);
  await waitFor(`!${dialog} && document.activeElement===${trigger}`);
  console.log('通过 R17：真实键盘 Tab 和 Shift+Tab 环绕、Escape 关闭并恢复触发按钮焦点。');

  assert.equal(await rpc('eth_getBalance',[fixture.wallet,'latest']), '0x0');
  await click(trigger);
  await waitFor(`${dialog}?.innerText.includes('余额不足')`, 55_000);
  await shot('wallet-balance.png');
  await rpc('anvil_setBalance',[fixture.wallet, '0xde0b6b3a7640000']);
  await click(textButton('重新估算 Gas'));
  await waitFor(`${textButton('确认并铸造')} && !${textButton('确认并铸造')}.disabled`);
  console.log('通过 R18：链上零余额时按钮不可用，Anvil 补余额后从同一弹窗重新估算并启用。');

  await evaluate('window.__p26Reject=true');
  await click(textButton('确认并铸造'));
  await waitFor('window.__p26Sends===1');
  for (let i=0; i<40; i++) {
    if ((await orderDetails()).sendAttempted === false) break;
    await sleep(200);
  }
  const rejected = await orderDetails();
  assert.equal(rejected.status,'ready_to_sign');
  assert.equal(rejected.sendAttempted,false);
  assert.equal(rejected.txHash,null);
  const retry = await fetch(origin+'/api/self-mint/prepare', { method:'POST', headers:auth,
    body:JSON.stringify({pendingScoreId:fixture.draft,walletAddress:fixture.wallet}) });
  assert.equal(retry.status,201);
  assert.equal((await retry.json()).orderId,fixture.order);
  console.log('通过 ETH 自付拒签与重试：模拟钱包返回 4001，登记发送标记清除，重试保留原订单。');

  await waitFor(`${textButton('确认并铸造')} && !${textButton('确认并铸造')}.disabled`);
  await click(textButton('确认并铸造'));
  await waitFor('window.__p26Sends===2');
  let current;
  for (let i=0; i<60; i++) {
    current=await orderDetails();
    if (current.txHash) break;
    await sleep(250);
  }
  assert.match(current.txHash??'',/^0x[0-9a-f]{64}$/i);
  const receipt=await rpc('eth_getTransactionReceipt',[current.txHash]);
  assert.equal(receipt.status,'0x1');
  assert.equal(receipt.to.toLowerCase(),fixture.contract);
  await waitFor(`document.querySelector('.self-mint-status')?.dataset.status==='success'`, 55_000);
  current=await orderDetails();
  assert.equal(current.status,'success');
  assert.equal(current.orderId,fixture.order);
  await shot('wallet-success.png');
  await press('Escape','Escape',27);
  await waitFor(`!${dialog} && Boolean(document.querySelector('article[data-status=success] a[href*="/${tokenId}"]'))`,35_000);
  console.log('通过订单提交到确认：模拟 EIP-1193 钱包转发 Anvil 真交易，收据成功，详情 API、弹窗与归档均显示成功。');
  console.log(JSON.stringify({chainId:11155111,contract:fixture.contract,txHash:current.txHash,orderId:fixture.order,status:current.status}));
} catch (error) {
  console.error(error.message);
  console.error('页面摘要', await evaluate('document.body.innerText.slice(0,1200)').catch(()=>null));
  console.error('页面异常', browser.pageErrors.slice(0,4));
  await shot('wallet-failure.png').catch(()=>{});
  process.exitCode=1;
} finally { browser.close(); }
