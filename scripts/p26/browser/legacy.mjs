import assert from 'node:assert/strict';
import { openBrowser, origin } from './shared.mjs';

const b=await openBrowser();
const {navigate,waitFor,evaluate,send}=b;
async function check(name,action) {
  try { await action(); console.log('通过',name); }
  catch(error) { process.exitCode=1; console.error('失败',name,error.message,b.pageErrors.slice(-3)); }
}

try {
  await check('R08 旧版 SVG 球保留隔离库曲目及数量',async()=>{
    const response=await fetch(origin+'/api/tracks');
    assert.equal(response.status,200);
    const {tracks}=await response.json();
    const titles=tracks.map(row=>row.title).sort();
    assert.ok(titles.length>0 && titles.length<35);
    await navigate('/v1');
    const nodes="document.querySelectorAll('g[data-z] g[data-sphere]')";
    await waitFor(`${nodes}.length>0`,30_000);
    const actual=await evaluate(`[...${nodes}].map(node=>[...node.querySelectorAll('text')].at(-1)?.textContent).sort()`);
    assert.deepEqual(actual,titles);
    console.log('旧版 SVG 球数',actual.length,'曲名与数据库一致');
  });
  await check('R30 可见页面持续低于 10fps 时降低 DPR',async()=>{
    await send('Emulation.setDeviceMetricsOverride',{width:800,height:600,deviceScaleFactor:2,mobile:false});
    await send('Page.addScriptToEvaluateOnNewDocument',{source:`(()=>{
      window.__p26Dpr=[];
      const info=console.info.bind(console);
      console.info=(...args)=>{if(String(args[0]).startsWith('[AutoDpr]'))window.__p26Dpr.push(String(args[0]));info(...args);};
      window.requestAnimationFrame=callback=>setTimeout(()=>callback(performance.now()),180);
      window.cancelAnimationFrame=clearTimeout;
    })()`});
    await navigate('/test3?autoDegrade=1');
    await waitFor("document.querySelector('[data-gl-health] canvas') && !document.hidden",35_000);
    const sample="window.__p26Dpr.find(line=>/FPS\\((?:[0-9])\\).*DPR/.test(line))";
    await waitFor(sample,16_000);
    console.log(await evaluate(sample));
  });
} finally { b.close(); }
