import assert from 'node:assert/strict';
import { checkDecoderRegistry, decoderIdOf, loadLedgers, type DecoderLedger, type DecoderRow } from './registry';

const tx = (seed: string) => seed.repeat(43).slice(0, 43);
const ok = [{ ok: true }, { ok: true }];
const ledger = (hex: string, seed: string, over: Partial<DecoderLedger> = {}): DecoderLedger => ({
  sha256: hex.repeat(64).slice(0, 64), bytes: 100, mime: 'text/html', state: 'verified',
  arTxId: tx(seed), gateways: ok, ...over,
});
const rowOf = (item: DecoderLedger): DecoderRow => ({
  id: decoderIdOf(item.sha256), ar_tx_id: item.arTxId!, sha256: item.sha256, bytes: item.bytes, mime: item.mime,
});

const oldOne = ledger('a', 'A');
const newOne = ledger('b', 'B');

// 单版本（当前生产）仍然通过。
assert.equal(checkDecoderRegistry([rowOf(oldOne)], rowOf(oldOne).id, [oldOne]).id, rowOf(oldOne).id);
// 新旧并存：活动指向新版，旧版保留。
assert.equal(
  checkDecoderRegistry([rowOf(oldOne), rowOf(newOne)], rowOf(newOne).id, [oldOne, newOne]).id,
  rowOf(newOne).id,
);
// 活动指针指向不存在的版本。
assert.throws(() => checkDecoderRegistry([rowOf(oldOne)], rowOf(newOne).id, [oldOne, newOne]), /不在登记表/);
// 登记表里有版本却没有本地账本。
assert.throws(() => checkDecoderRegistry([rowOf(oldOne), rowOf(newOne)], rowOf(newOne).id, [newOne]), /缺少本地/);
// 账本未 verified 或网关不足。
assert.throws(() => checkDecoderRegistry([rowOf(newOne)], rowOf(newOne).id,
  [ledger('b', 'B', { state: 'uploaded' })]), /未 verified/);
assert.throws(() => checkDecoderRegistry([rowOf(newOne)], rowOf(newOne).id,
  [ledger('b', 'B', { gateways: [{ ok: true }] })]), /双网关/);
// 登记行与账本 txid 不一致。
assert.throws(() => checkDecoderRegistry([{ ...rowOf(newOne), ar_tx_id: tx('Z') }], rowOf(newOne).id, [newOne]), /不一致/);
assert.throws(() => checkDecoderRegistry([], 'x', []), /为空/);

// 仓库里现有账本必须全部是合法的 verified 账本。
for (const item of loadLedgers(process.cwd())) {
  assert.equal(item.state, 'verified', `账本 ${item.sha256.slice(0, 12)} 必须 verified`);
}
console.log('✅ decoder registry 校验通过');
