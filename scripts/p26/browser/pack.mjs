import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { openBrowser, sleep } from './shared.mjs';

const fixture=JSON.parse(await readFile(process.env.P26_LOCAL_DATA,'utf8'));
const cdp=await openBrowser();
const {navigate,waitFor,click,evaluate,send,shot}=cdp;
const open='document.querySelector(".score-pack__button")';
const cid='pack-local-stable';
try {
  await send('Page.addScriptToEvaluateOnNewDocument',{source:`(()=>{
    const wallet=${JSON.stringify(fixture.wallet)},opener=${JSON.stringify(fixture.contract)};
    const orderId=${JSON.stringify(cid)};
    const tx='0x'+'7'.repeat(64),signature='0x'+'8'.repeat(130);
    window.__p26PackMock=true;
    window.__p26PackObserved={reads:0,vouchers:[],submissions:[]};
    let issued=false, opened=false;
    const fetch0=window.fetch.bind(window);
    window.fetch=async(input,opts)=>{
      const u=new URL(typeof input==='string'?input:input.url,location.origin);
      if(u.pathname==='/api/score-pack/status'){
        window.__p26PackObserved.reads++;
        return Response.json({enabled:true,owner:wallet,opened,account:opener,accountDeployed:opened,
          order:issued?{orderId,status:opened?'success':'awaiting_wallet',txHash:opened?tx:null}:null,
          pack:opened?{txHash:tx,blockNumber:'5',trackTokenId:'12',trackBalance:'1',sounds:[{id:'4',balance:'1'}]}:null});
      }
      if(u.pathname==='/api/score-pack/voucher'){
        issued=true;
        window.__p26PackObserved.vouchers.push(orderId);
        return Response.json({orderId,opener,signer:wallet,signature,
          voucher:{scoreTokenId:'262601',holder:wallet,trackTokenId:'12',soundIds:['4'],deadline:String(Math.floor(Date.now()/1000)+180)}});
      }
      if(u.pathname==='/api/score-pack/submission'){
        const body=JSON.parse(opts.body);
        window.__p26PackObserved.submissions.push({orderId:body.orderId,txHash:body.txHash});
        opened=body.orderId===orderId&&body.txHash===tx;
        return Response.json({ok:opened},{status:opened?200:409});
      }
      return fetch0(input,opts);
    };
  })()`});
  await navigate('/score/11155111/'+fixture.contract+'/262601/pack');
  await waitFor(open,70_000);
  await sleep(300);
  assert.equal(await evaluate('window.__p26PackObserved.reads'),1);
  await evaluate('window.__p26Reject=true');
  await click(open);
  await waitFor("document.querySelector('.score-pack__error')?.textContent.includes('取消钱包确认')");
  await waitFor("document.querySelector('.score-pack__state')?.textContent.includes('等待钱包确认')");
  assert.equal(await evaluate(`!!${open} && !${open}.disabled`),true);
  assert.equal(await evaluate('window.__p26PackObserved.submissions.length'),0);
  await shot('pack-rejected.png');
  await click(open);
  await waitFor("document.querySelector('.score-pack__state')?.textContent.includes('已开通')");
  assert.equal(await evaluate('document.querySelectorAll(".pack-assets .pack-chip[data-held=true]").length'),2);
  const data=await evaluate('window.__p26PackObserved');
  assert.deepEqual(data.vouchers,[cid,cid]);
  assert.deepEqual(data.submissions,[{orderId:cid,txHash:'0x'+'7'.repeat(64)}]);
  await shot('pack-opened.png');
  console.log('通过 R07/R19：模拟开包 API 与钱包，拒绝后仍可继续原订单；详情与操作面板共用初始一次状态读取，确认后同步显示素材和已开通。');
} catch(error) {
  console.error(error.message,cdp.pageErrors.slice(0,4));
  await shot('pack-failure.png').catch(()=>{});
  process.exitCode=1;
} finally {cdp.close();}
