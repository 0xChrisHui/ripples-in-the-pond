import '../../_env';
import { createClient } from '@supabase/supabase-js';
import {
  assertLedgerVerified, checkDecoderRegistry, decoderIdOf, loadLedgers, rowMatchesLedger,
  sourceSha256, type DecoderRow,
} from '../decoder/registry';

// 把"新铸造乐谱使用的活动解码器"从旧版切到当前源码对应的新版。
// 只做两件事：登记新版（追加一行，旧版保留）+ 单例指针换 decoder_id（带旧值比对，原子）。
// 已入队/已下单的任务在创建时已把旧版写进自己的行，不跟随指针，所以不受影响。
const mode = process.argv.slice(2).join(' ');
const EXECUTE = mode === '--execute --confirm-production-write';
if (!EXECUTE && mode !== '--audit') throw new Error('用法：--audit | --execute --confirm-production-write');

function required(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`缺少 ${name}`);
  return value;
}

async function main(): Promise<void> {
  const root = process.cwd();
  const source = sourceSha256(root);
  const ledgers = loadLedgers(root);
  const ledger = ledgers.find((item) => item.sha256 === source.sha256 && item.bytes === source.bytes);
  if (!ledger) throw new Error('当前 decoder 源码没有对应的本地账本，先 upload + verify');
  assertLedgerVerified(ledger);
  const newId = decoderIdOf(ledger.sha256);

  const client = createClient(required('NEXT_PUBLIC_SUPABASE_URL'), required('SUPABASE_SERVICE_ROLE_KEY'), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const [decoders, core, activeQueue] = await Promise.all([
    client.from('permanent_decoders').select('id,ar_tx_id,sha256,bytes,mime'),
    client.from('permanent_core_active').select('*'),
    client.from('score_nft_queue').select('id').not('status', 'in', '(success,failed)'),
  ]);
  for (const result of [decoders, core, activeQueue]) if (result.error) throw result.error;
  if (core.data?.length !== 1) throw new Error('permanent_core_active 必须恰好 1 行');
  const rows = (decoders.data ?? []) as DecoderRow[];
  const oldId: string = core.data[0].decoder_id;
  const existing = rows.find((row) => row.id === newId);
  if (existing && !rowMatchesLedger(existing, ledger)) throw new Error(`${newId} 已登记但身份与账本不一致`);
  // 旧版必须是已知且有账本的版本，才能保证可回滚。
  checkDecoderRegistry(rows.filter((row) => row.id === oldId), oldId, ledgers);

  console.log(JSON.stringify({
    mode: EXECUTE ? 'execute' : 'audit', from: oldId, to: newId, arTxId: ledger.arTxId,
    alreadyRegistered: Boolean(existing), alreadyActive: oldId === newId,
    inFlightQueueRows: activeQueue.data?.length ?? 0,
  }));
  if (!EXECUTE || oldId === newId) return;

  if (!existing) {
    const inserted = await client.from('permanent_decoders').insert({
      id: newId, ar_tx_id: ledger.arTxId, sha256: ledger.sha256, bytes: ledger.bytes,
      mime: ledger.mime, verified_at: new Date().toISOString(),
    });
    if (inserted.error) throw inserted.error;
  }
  // 带旧值比对：若指针已被别人改过，更新 0 行并报错，而不是覆盖。
  const switched = await client.from('permanent_core_active')
    .update({ decoder_id: newId, activated_at: new Date().toISOString() })
    .eq('singleton', true).eq('decoder_id', oldId).select('*').single();
  if (switched.error) throw switched.error;
  console.log(`✅ 活动 decoder 已切换：${oldId} → ${newId}（回滚：把 decoder_id 改回 ${oldId}）`);
}

void main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
