import assert from 'node:assert/strict';
import { openBrowser, sleep } from './shared.mjs';

const b=await openBrowser();
const {navigate,waitFor,evaluate,click,send,shot}=b;
const row=(label)=>`[...document.querySelectorAll('article[data-status="ready"]')].find(r=>r.innerText.includes(${JSON.stringify(label)}))`;
const play=(label)=>`${row(label)}?.querySelector('.me-archive-row__actions button')`;
const observed='window.__p26RecordingKeys';
const isBase="window.__p26RecordingAudio.findLast(a=>a.src.includes('/tracks/001.mp3'))";
try {
  await send('Page.addScriptToEvaluateOnNewDocument',{source:`(()=>{
    const first='26b00000-0000-0000-0000-000000000021',second='26b00000-0000-0000-0000-000000000022';
    const fetch0=window.fetch;
    window.__p26IntentWrites=[];
    window.fetch=async(...args)=>{
      const response=await fetch0(...args);
      const url=new URL(typeof args[0]==='string'?args[0]:args[0].url,location.origin);
      if(url.pathname==='/api/score-pack/intent')
        window.__p26IntentWrites.push({wanted:JSON.parse(args[1].body).wanted,status:response.status});
      if(url.pathname!=='/api/me/scores'||!response.ok)return response;
      const payload=await response.json();
      const a=payload.scores?.find(x=>x.id===first),b=payload.scores?.find(x=>x.id===second);
      if(a&&b){b.track={...b.track,id:a.track.id};window.__p26SameTrack=a.track.id===b.track.id;}
      return new Response(JSON.stringify(payload),{status:response.status,headers:{'Content-Type':'application/json'}});
    };
    const bytes=new WeakMap(), buffers=new WeakMap();
    const fromResponse=Response.prototype.arrayBuffer, slice=ArrayBuffer.prototype.slice;
    Response.prototype.arrayBuffer=async function(){
      const data=await fromResponse.call(this);
      if(this.url.includes('/sounds/'))bytes.set(data,this.url.split('/').at(-1).replace('.mp3',''));
      return data;
    };
    ArrayBuffer.prototype.slice=function(...args){
      const result=slice.apply(this,args);
      if(bytes.has(this))bytes.set(result,bytes.get(this));
      return result;
    };
    const decode=BaseAudioContext.prototype.decodeAudioData;
    BaseAudioContext.prototype.decodeAudioData=function(arg,...args){
      return decode.call(this,arg,...args).then(buffer=>{if(bytes.has(arg))buffers.set(buffer,bytes.get(arg));return buffer;});
    };
    window.__p26RecordingKeys=[];
    const start=AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start=function(...args){
      if(buffers.has(this.buffer))window.__p26RecordingKeys.push(buffers.get(this.buffer));
      return start.apply(this,args);
    };
    window.__p26RecordingAudio=[];
    window.Audio=new Proxy(Audio,{construct(t,args){const a=Reflect.construct(t,args);window.__p26RecordingAudio.push(a);return a;}});
  })()`});

  await navigate('/me');
  const ready=`${row('P26 录音甲')} && ${row('P26 录音乙')} && window.__p26SameTrack`;
  await waitFor(ready,95_000);
  const checkbox=`${row('P26 录音甲')}.querySelector('.me-archive-row__pack input')`;
  const writeIntent=async(wanted)=>{
    await waitFor(`!${checkbox}.disabled`);
    await click(checkbox);
    await waitFor(`window.__p26IntentWrites.some(x=>x.wanted===${wanted} && x.status===200)`,10000);
    await waitFor(`${checkbox}.checked===${wanted} && !${checkbox}.disabled`);
  };
  try {
    if (await evaluate(`!!(${checkbox})`)) {
      if(await evaluate(`${checkbox}.checked`)) await writeIntent(false);
      await writeIntent(true);
      await navigate('/me');
      await waitFor(ready,95_000);
      assert.equal(await evaluate(`${checkbox}.checked`),true);
      await writeIntent(false);
      await navigate('/me');
      await waitFor(ready,95_000);
      assert.equal(await evaluate(`${checkbox}.checked`),false);
      console.log('通过 R20：真实隔离库开包意图分别写入和删除，两次页面重读恢复对应勾选值。');
    }
  } catch(error) {
    console.error('R20 未完成',error.message,await evaluate('window.__p26IntentWrites'));
    process.exitCode=1;
  }
  await click(play('P26 录音甲'));
  await waitFor(`${observed}.length>=2`,18_000);
  assert.deepEqual((await evaluate(observed)).slice(0,2),['a','b']);
  await click(play('P26 录音乙'));
  await waitFor(`${observed}.includes('d')`,12_000);
  assert.deepEqual((await evaluate(observed)).slice(0,3),['a','b','d']);
  await evaluate("Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));true");
  await waitFor(`${isBase}?.paused`,5000);
  await sleep(4300);
  assert.deepEqual(await evaluate(observed),['a','b','d']);
  await evaluate("delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));true");
  await click(play('P26 录音甲'));
  await waitFor(`${observed}.length>=4 && !${isBase}?.paused`);
  const timeOrigin=await evaluate('performance.timeOrigin');
  await click('document.querySelector(".pond-global-header a[href=\\"/lens\\"]")');
  await waitFor("location.pathname==='/lens'",20_000);
  assert.equal(await evaluate('performance.timeOrigin'),timeOrigin,'必须是同一文档的离页');
  await waitFor(`${isBase}?.paused`,5000);
  const keys=await evaluate(observed);
  await sleep(4300);
  assert.deepEqual(await evaluate(observed),keys);
  await shot('recording-leave.png');
  console.log('通过 R05/R06：真实浏览器解码与音源顺序甲 a→b、切乙 d；模拟可见性事件停止媒体和尾随按键；同文档离页停止试听。');
} catch(error) {
  console.error(error.message, b.pageErrors.slice(0,4));
  console.error('页面音频探针',await evaluate(`JSON.stringify({keys:${observed},audios:window.__p26RecordingAudio?.map(a=>({src:a.src,paused:a.paused})),text:document.body.innerText.slice(0,550)})`).catch(()=>null));
  await shot('recordings-failure.png').catch(()=>{});
  process.exitCode=1;
} finally {b.close();}
