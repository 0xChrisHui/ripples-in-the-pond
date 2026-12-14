import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

// 永久解码器登记表的纯校验：允许多个历史版本并存，只要求"活动版本有效、每个版本都有本地 verified 账本"。
export type DecoderRow = { id: string; ar_tx_id: string; sha256: string; bytes: number; mime: string };
export type DecoderLedger = {
  sha256: string; bytes: number; mime: string; state: string; arTxId: string | null; gateways: unknown[];
};

const LEDGER_DIR = 'data/score-decoder/v3-publications';
const TX = /^[A-Za-z0-9_-]{43}$/;

export const decoderIdOf = (sha256: string): string => `score-decoder-v3-${sha256.slice(0, 12)}`;

export function sourceSha256(root: string): { sha256: string; bytes: number } {
  const bytes = readFileSync(join(root, 'src/score-decoder/index.html'));
  return { sha256: createHash('sha256').update(bytes).digest('hex'), bytes: bytes.length };
}

export function loadLedgers(root: string): DecoderLedger[] {
  const dir = join(root, LEDGER_DIR);
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((name) => name.endsWith('.json'))
    .map((name) => JSON.parse(readFileSync(join(dir, name), 'utf8')) as DecoderLedger);
}

/** 本地账本必须是 verified 且达到双网关 quorum，才有资格登记到生产。 */
export function assertLedgerVerified(ledger: DecoderLedger): void {
  const okGateways = ledger.gateways.filter((item) => (item as { ok?: boolean }).ok === true).length;
  if (ledger.state !== 'verified' || !ledger.arTxId || !TX.test(ledger.arTxId) || okGateways < 2
    || ledger.mime !== 'text/html') {
    throw new Error(`decoder ${ledger.sha256.slice(0, 12)} 本地账本未 verified 或未达双网关`);
  }
}

export function rowMatchesLedger(row: DecoderRow, ledger: DecoderLedger): boolean {
  return row.id === decoderIdOf(ledger.sha256) && row.ar_tx_id === ledger.arTxId
    && row.sha256 === ledger.sha256 && Number(row.bytes) === ledger.bytes && row.mime === ledger.mime;
}

/** 返回活动解码器行；任何一项不成立就抛错。历史版本只读保留，不要求唯一。 */
export function checkDecoderRegistry(
  rows: DecoderRow[], activeDecoderId: string, ledgers: DecoderLedger[],
): DecoderRow {
  if (rows.length < 1) throw new Error('permanent_decoders 为空');
  if (new Set(rows.map((row) => row.id)).size !== rows.length) throw new Error('decoder id 重复');
  const active = rows.find((row) => row.id === activeDecoderId);
  if (!active) throw new Error(`活动 decoder ${activeDecoderId} 不在登记表中`);
  for (const row of rows) {
    const ledger = ledgers.find((item) => item.sha256 === row.sha256);
    if (!ledger) throw new Error(`decoder ${row.id} 缺少本地 verified 账本`);
    assertLedgerVerified(ledger);
    if (!rowMatchesLedger(row, ledger)) throw new Error(`decoder ${row.id} 与本地账本身份不一致`);
  }
  return active;
}
