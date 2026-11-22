import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { openBrowser, origin, sleep } from './shared.mjs';

const b=await openBrowser();
const {navigate,viewport,waitFor,evaluate,click,send,shot}=b;
let failed=false;
async function check(name,fn){
  try {await fn();console.log('通过',name);}
  catch(error){failed=true;console.error('失败',name,error.message);console.error(b.pageErrors.slice(-3));}
}
try {
  await send('Page.addScriptToEvaluateOnNewDocument',{source:`(()=>{
    Object.defineProperty(navigator,'clipboard',{configurable:true,value:{async writeText(text){
      await new Promise(done=>setTimeout(done,45));
      if(window.__p26ClipboardReject)throw Error('local denied');
      window.__p26ClipboardText=text;
    }}});
  })()`});
  await check('R42 Echo 原型异步复制与拒绝回退',async()=>{
    await navigate('/p26-echo-prototype/index.html');
    await waitFor("window.__pondEchoReady && document.querySelector('#copy')");
    await click("document.querySelector('#copy')");
    await waitFor("document.querySelector('#copy').textContent==='已复制完整 36 位'");
    assert.equal(await evaluate('window.__p26ClipboardText'),await evaluate('window.POND_ECHO.recipe'));
    await evaluate('window.__p26ClipboardReject=true');
    await click("document.querySelector('#copy')");
    await waitFor("document.querySelector('#copy').textContent===window.POND_ECHO.recipe");
    await shot('prototype-copy.png');
  });
  await check('R08 曲目不足时 DOM 只对应真实测试曲目',async()=>{
    const response=await fetch(origin+'/api/tracks');
    assert.equal(response.status,200);
    const payload=await response.json();
    const rows=Array.isArray(payload)?payload:payload.tracks;
    assert.ok(Array.isArray(rows) && rows.length>0 && rows.length<35);
    await navigate('/');
    const balls="document.querySelectorAll('.pond-home-surface button[data-render-node-id]')";
    await waitFor(`${balls}.length>0`,60_000);
    const nodes=await evaluate(`Array.from(${balls},node=>node.dataset.renderNodeId)`);
    assert.equal(new Set(nodes).size,rows.length);
    console.log('数据库曲目数',rows.length,'DOM 身份数',new Set(nodes).size);
  });
  const catalog=JSON.parse(await readFile(new URL('../../../src/lib/music-catalog/data/tracks-source.json',import.meta.url),'utf8'));
  const ids=Object.fromEntries(catalog.map(({week,id})=>[week,id]));
  // 隔离库历史种子的 ID 与 Lens 曲目目录不同，只对 Lens 用例对齐目录坐标。
  await send('Page.addScriptToEvaluateOnNewDocument',{source:`(()=>{
    const ids=${JSON.stringify(ids)},fetch0=window.fetch.bind(window);
    window.fetch=async(input,...rest)=>{
      const response=await fetch0(input,...rest);
      if(location.pathname!=='/lens'||input!=='/api/tracks'||!response.ok)return response;
      const payload=await response.json();
      payload.tracks=payload.tracks.map(row=>({...row,id:ids[row.week]??row.id,arweave_url:null,audio_gateway_urls:[],
        audio_url:'/media/'+ 'A'.repeat(43)}));
      return Response.json(payload);
    };
  })()`});
  const lensReady="document.querySelector('.lens-veil')?.dataset.on==='true' && document.querySelector('button[data-track-id]')";
  const lensTrack="new URLSearchParams(location.search).get('track')";
  await check('R29 Lens 音乐球的辅助技术 click 与原生 Enter 激活',async()=>{
    await navigate('/lens');
    await waitFor(lensReady,60_000);
    await send('Emulation.setFocusEmulationEnabled',{enabled:true});
    const buttons="[...document.querySelectorAll('button[data-track-id]')].filter(node=>node.getClientRects().length)";
    assert.equal(await evaluate(lensTrack),null);
    assert.equal((await send('Runtime.evaluate',{
      expression:`(()=>{const node=${buttons}[0];window.__p26First=node.dataset.trackId;node.click();return document.activeElement!==node;})()`,
      returnByValue:true,userGesture:true,
    })).result.value,true);
    await waitFor(lensTrack);
    const first=await evaluate(lensTrack);
    const alt=`${buttons}.find(node=>node.dataset.trackId!==window.__p26First)`;
    assert.equal(await evaluate(`(()=>{const node=${alt};node.focus();return document.activeElement===node;})()`),true);
    assert.equal(await evaluate(lensTrack),first);
    const key={key:'Enter',code:'Enter',windowsVirtualKeyCode:13,nativeVirtualKeyCode:13};
    await send('Input.dispatchKeyEvent',{type:'keyDown',...key,text:'\r',unmodifiedText:'\r'});
    await send('Input.dispatchKeyEvent',{type:'keyUp',...key});
    await waitFor(`${lensTrack} && ${lensTrack}!==${JSON.stringify(first)}`);
    console.log('两种激活写回的曲号',first,await evaluate(lensTrack));
  });
  await check('R28 移动触摸拖动超过阈值后不激活音乐球',async()=>{
    await viewport(393,852,true);
    await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:2});
    await navigate('/lens');
    await waitFor(lensReady,60_000);
    const point=`(()=>{for(const node of document.querySelectorAll('button[data-track-id]')){
      const r=node.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
      if(x>64&&x<innerWidth-64&&y>100&&y<innerHeight-100&&document.elementFromPoint(x,y)?.closest('button')===node)return {x,y};
    }return null;})()`;
    const touch=(type,touchPoints)=>send('Input.dispatchTouchEvent',{type,touchPoints});
    await waitFor(point);
    const p=await evaluate(point);
    await touch('touchStart',[p]);
    await touch('touchMove',[{x:p.x+36,y:p.y}]);
    await touch('touchEnd',[]);
    await sleep(550);
    assert.equal(await evaluate(lensTrack),null);
    await waitFor(point);
    await touch('touchStart',[await evaluate(point)]);
    await touch('touchEnd',[]);
    await waitFor(lensTrack);
    await shot('lens-touch.png');
  });
} finally {
  b.close();
  if(failed)process.exitCode=1;
}
