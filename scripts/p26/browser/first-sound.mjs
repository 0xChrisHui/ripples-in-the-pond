import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { promisify } from 'node:util';
import { join } from 'node:path';
import { openBrowser, origin } from './shared.mjs';

const browser=await openBrowser();
const output=join(process.env.P26_EVIDENCE,'first-sound-error.json');
try {
  await browser.send('Page.addScriptToEvaluateOnNewDocument',{source:`(()=>{
    const fetch0=window.fetch.bind(window);
    window.fetch=(input,...rest)=>{
      const url=new URL(typeof input==='string'?input:input.url,location.origin);
      if(url.pathname.startsWith('/media/') || /arweave|ardrive|permagate/.test(url.hostname))
        return Promise.resolve(new Response('P26 注入媒体故障',{status:503}));
      return fetch0(input,...rest);
    };
  })()`});
  let code=0;
  const env={...process.env,P15_CDP_URL:'http://127.0.0.1:'+process.env.P26_CDP_PORT,
    P15_SITE_URL:origin,P15_OUTPUT:output,P15_BYPASS_SECRET:'',P15_SCORE_TOKENS:'1'};
  try {await promisify(execFile)(process.execPath,['scripts/p15-i/measure-score.mjs'],{env,timeout:130_000,windowsHide:true});}
  catch(error){code=error.code;if(code!==1)throw error;}
  const result=JSON.parse(await readFile(output,'utf8'));
  assert.equal(code,1);
  assert.equal(result.pass,false);
  for(const cache of ['cold','hot']){
    assert.equal(result[cache].valid,0);
    assert.equal(result[cache].samples[0].afterClick.state,'error');
    assert.equal(result[cache].samples[0].successful,false);
  }
  console.log('通过 R39：两轮真实浏览器播放故障样本均记为无效，原测量脚本按预期退出 1。');
} finally { browser.close(); }
