import assert from 'node:assert/strict';
import { openBrowser, origin, sleep } from './shared.mjs';

const b=await openBrowser();
const {navigate,waitFor,evaluate,click,viewport,shot,send}=b;
const anchor = 'document.querySelector(".score-record-anchor")';
const toggle = 'document.querySelector(".score-record-anchor__toggle")';
const position = 'Number(document.querySelector(".score-record-anchor__progress[role=slider]")?.getAttribute("aria-valuenow"))';
const playing = `${anchor}?.dataset.playbackState==='playing'`;
const tested=[];
async function startPlayback() {
  const intent="performance.getEntriesByName('p15:audio-intent').length";
  await waitFor("document.readyState==='complete'");
  for (let i=0;i<24;i++) {
    await click(toggle);
    await sleep(180);
    if (await evaluate(intent)) return;
  }
  assert.fail('浏览器未水合播放按钮或未收到播放意图');
}
async function check(name, action) {
  try {
    await action(); tested.push(name); console.log('通过',name);
  } catch(error) {
    console.error('失败',name,error.message);
    console.error('页面异常',b.pageErrors.slice(0,3));
    console.error('播放探针',await evaluate(`JSON.stringify({state:${anchor}?.dataset.playbackState,
      marks:performance.getEntriesByType('mark').map(x=>x.name),
      media:performance.getEntriesByType('resource').filter(x=>x.name.includes('/media/')).map(x=>x.name),
      audio:window.__p26Audio?.map(a=>[a.src,a.ended,a.error?.code]),hint:${anchor}?.innerText})`).catch(()=>null));
    await shot(`${name.split(' ')[0]}-failure.png`).catch(()=>{});
    process.exitCode=1;
  }
}

try {
  await send('Page.addScriptToEvaluateOnNewDocument',{source:`(()=>{
    window.__p26Audio=[];
    window.Audio=new Proxy(Audio,{construct(t,args){const a=Reflect.construct(t,args);window.__p26Audio.push(a);return a;}});
    window.__p26Share=[];
    window.open=(...args)=>{window.__p26Share.push(args);return null;};
  })()`});

  await check('R21 分享地址、noopener 和当前页面',async()=>{
    await navigate('/score/1');
    await waitFor(`${anchor} && document.body.innerText.includes('P26 本地试听主网坐标')`,55_000);
    await click('document.querySelector(".score-share-actions summary")');
    await waitFor('document.querySelector(".score-share-actions details").open');
    await click('[...document.querySelectorAll(".score-share-actions__menu button")].find(x=>x.textContent.includes("分享到 X"))');
    const result=await evaluate('window.__p26Share.at(-1)');
    const [url,target,features]=result;
    assert.equal(new URL(url).searchParams.get('url'),origin+'/score/1');
    assert.equal(target,'_blank');
    assert.match(features,/noopener/);
    assert.equal(await evaluate('location.pathname'),'/score/1');
    assert.equal(await evaluate('document.querySelector(".score-share-actions details").open'),true);
    await click('document.querySelector(".score-share-actions__menu button")');
    await waitFor('document.querySelector(".score-share-actions__menu button").textContent.trim()==="已复制"');
    await shot('score-share.png');
  });

  await check('R24 流式底轨结束后尾音、暂停恢复与重播',async()=>{
    await navigate('/score/1');
    await waitFor(toggle,55_000);
    await startPlayback();
    await waitFor(playing,18_000);
    await waitFor("performance.getEntriesByName('p15:streaming-base-started').length>0",8_000);
    const base='window.__p26Audio.find(a=>a.src.includes("/media/"))';
    await waitFor(`${base}?.ended && ${playing}`,20_000);
    await waitFor(`${position}>${base}.duration*1000+60`,2500);
    await click(toggle);
    await waitFor(`${anchor}?.dataset.playbackState==='paused'`);
    const before=await evaluate(position);
    await sleep(260);
    assert.equal(await evaluate(position),before);
    await click(toggle);
    await waitFor(`${playing} && ${position}>${before}`);
    await waitFor(`${anchor}?.dataset.playbackState==='ended'`,18_000);
    await click(toggle);
    await waitFor(`${playing} && ${position}<${before}`);
    await shot('score-playback.png');
  });

  await check('R22 播放中桌面到手机视口缩放',async()=>{
    await navigate('/score/1');
    await waitFor(toggle,55_000);
    await startPlayback();
    await waitFor(playing,18_000);
    await viewport(393,852,true);
    await waitFor('innerWidth===393');
    const rect=await evaluate(`(()=>{const r=${anchor}.getBoundingClientRect();return {x:r.x,right:r.right,width:r.width,viewport:innerWidth};})()`);
    assert.ok(rect.width>20 && rect.x>=-2 && rect.right<=rect.viewport+2,JSON.stringify(rect));
    await waitFor(`${playing} || ${anchor}.dataset.playbackState==='ended'`);
    await shot('score-mobile.png');
    await viewport(900,720);
    await waitFor('innerWidth===900');
    assert.equal(await evaluate(`!!${anchor}`),true);
  });

  await check('R23 数字短链与 OP Sepolia 长链各读本地快照',async()=>{
    await navigate('/score/11155420/0x'+'1'.repeat(40)+'/1');
    await waitFor("document.body.innerText.includes('P26 本地试听测试坐标')",60_000);
    assert.equal(await evaluate("document.body.innerText.includes('P26 本地试听主网坐标')"),false);
    await navigate('/score/1');
    await waitFor("document.body.innerText.includes('P26 本地试听主网坐标')",45_000);
  });
  console.log(JSON.stringify({passed:tested,pageErrors:b.pageErrors.slice(0,5)}));
} finally { b.close(); }
