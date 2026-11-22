// 用 Base 链 ETH 换 Turbo credits
// 首次充值：npx tsx scripts/arweave/topup-turbo.ts [tokenAmountWei]，省略金额时用余额的 90%。
// 恢复：追加 --reconcile；旧版本未写记录时可用 --reconcile <已核实的交易哈希>。
// 上一笔已确认后，下一次充值需追加 --new [tokenAmountWei]。

import '../_env';
import { closeSync, existsSync, openSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { createPublicClient, http, formatEther, type Hex } from 'viem';
import { base } from 'viem/chains';
import { TurboFactory } from '@ardrive/turbo-sdk';

type Wallet = {
  address: `0x${string}`;
  privateKey: `0x${string}`;
  token: 'base-eth';
};

const CREDITS_POLL_MS = 3000;
const CREDITS_TIMEOUT_MS = 5 * 60 * 1000;
const TX_HASH = /^0x[0-9a-f]{64}$/i;

type Journal = { wallet: string; amount: string; startedAt: number; txId: Hex | null; confirmed: boolean };

function saveJournal(path: string, entry: Journal) {
  const temp = `${path}.${randomUUID()}.tmp`;
  writeFileSync(temp, JSON.stringify(entry, null, 2) + '\n', { flag: 'wx', flush: true });
  renameSync(temp, path);
}

function readJournal(path: string, address: string): Journal | null {
  if (!existsSync(path)) return null;
  const entry = JSON.parse(readFileSync(path, 'utf-8')) as Journal;
  if (entry.wallet !== address.toLowerCase() || !/^[1-9]\d*$/.test(entry.amount) || !Number.isFinite(entry.startedAt)
    || (entry.txId !== null && !TX_HASH.test(entry.txId)) || typeof entry.confirmed !== 'boolean'
    || (entry.confirmed && !entry.txId)) throw new Error('本地充值记录无效，需手动核对');
  return entry;
}

async function main() {
  const path = process.env.TURBO_WALLET_PATH;
  if (!path) throw new Error('TURBO_WALLET_PATH 未配置（检查 .env.local）');
  const wallet = JSON.parse(readFileSync(path, 'utf-8')) as Wallet;
  if (wallet.token !== 'base-eth') {
    throw new Error(`期望 token=base-eth，实际 ${wallet.token}`);
  }
  const pathToJournal = `${path}.base-topup.json`;
  const lockPath = `${pathToJournal}.lock`;
  const lock = openSync(lockPath, 'wx');
  try {
    await run(wallet, pathToJournal);
  } finally {
    closeSync(lock);
    unlinkSync(lockPath);
  }
}

async function run(wallet: Wallet, path: string) {
  const [action, value, extra] = process.argv.slice(2);
  const reconcile = action === '--reconcile';
  const newPayment = action === '--new';
  if (extra || (value && !reconcile && !newPayment) || (action?.startsWith('--') && !reconcile && !newPayment)) {
    throw new Error('用法：输入金额、--new [金额] 或 --reconcile [交易哈希]');
  }
  let entry = readJournal(path, wallet.address);
  const client = TurboFactory.authenticated({ privateKey: wallet.privateKey, token: 'base-eth' });
  const pub = createPublicClient({ chain: base, transport: http(process.env.BASE_RPC_URL) });
  if (reconcile) {
    if (value && !TX_HASH.test(value)) throw new Error('交易哈希格式错误');
    if (value && entry?.txId && entry.txId.toLowerCase() !== value.toLowerCase()) {
      throw new Error('输入的交易哈希与充值记录不符');
    }
    if (value && !entry?.txId) {
      if (await pub.getChainId() !== base.id) throw new Error('RPC 不是 Base 主网');
      const tx = await pub.getTransaction({ hash: value as Hex });
      if (tx.from.toLowerCase() !== wallet.address.toLowerCase() || tx.value <= 0n
        || (entry && tx.value.toString() !== entry.amount)
        || tx.blockNumber == null || !tx.to || tx.input !== '0x') {
        throw new Error('链上发送人、金额或交易类型与充值记录不符');
      }
      const [block, receipt] = await Promise.all([
        pub.getBlock({ blockNumber: tx.blockNumber }),
        pub.getTransactionReceipt({ hash: tx.hash }),
      ]);
      const blockTime = Number(block.timestamp) * 1000;
      if (receipt.status !== 'success') throw new Error('Base 充值交易未成功');
      if (entry && blockTime + 120_000 < entry.startedAt) throw new Error('交易早于本次充值');
      entry = {
        wallet: wallet.address.toLowerCase(), amount: tx.value.toString(),
        startedAt: entry?.startedAt ?? blockTime, txId: tx.hash, confirmed: false,
      };
      saveJournal(path, entry);
    }
    if (!entry) throw new Error('没有本地充值记录。请用 --reconcile <已核实的交易哈希> 恢复。');
    return await reconcilePayment(client, path, entry);
  }
  if (entry && (!entry.confirmed || !newPayment)) {
    throw new Error(entry.confirmed ? '上一笔已到账。再次充值请明确使用 --new。'
      : '上一笔尚未确认，请先使用 --reconcile 对账。');
  }
  if (newPayment && !entry) throw new Error('首次充值直接运行脚本即可');
  if (await pub.getChainId() !== base.id) throw new Error('RPC 不是 Base 主网');
  const balance = await pub.getBalance({ address: wallet.address });
  const input = newPayment ? value : action;
  if (input && !/^[1-9]\d*$/.test(input)) throw new Error('充值金额必须为正整数 wei');
  const amount = input ? BigInt(input) : (balance * 9n) / 10n;
  if (amount <= 0n || amount >= balance) throw new Error('充值金额必须大于零并预留 Base ETH 手续费');
  console.log(`充值金额：${formatEther(amount)} ETH`);
  entry = { wallet: wallet.address.toLowerCase(), amount: amount.toString(), startedAt: Date.now(), txId: null, confirmed: false };
  saveJournal(path, entry);
  const result = await client.topUpWithTokens({ tokenAmount: entry.amount }).catch(() => {
    throw new Error('发起充值后未取得交易哈希。请核对 Base 钱包记录，再使用 --reconcile <交易哈希>。');
  });
  if (!TX_HASH.test(result.id)) throw new Error('Turbo 返回的交易哈希无效，请先核对 Base 钱包记录。');
  entry.txId = result.id as Hex;
  entry.confirmed = result.status === 'confirmed';
  saveJournal(path, entry);
  await reconcilePayment(client, path, entry);
}

async function reconcilePayment(client: ReturnType<typeof TurboFactory.authenticated>, path: string, entry: Journal) {
  if (!entry.txId) throw new Error('请先在 Base 钱包记录中核实交易，再传入 --reconcile <交易哈希>');
  const deadline = Date.now() + CREDITS_TIMEOUT_MS;
  while (!entry.confirmed && Date.now() < deadline) {
    const result = await client.submitFundTransaction({ txId: entry.txId });
    if (result.id.toLowerCase() !== entry.txId.toLowerCase()) throw new Error('Turbo 返回的充值交易不一致');
    if (result.status === 'failed') throw new Error(`Turbo 未确认充值 ${entry.txId}，请核对原交易。`);
    if (result.status === 'confirmed') {
      entry.confirmed = true;
      saveJournal(path, entry);
    } else {
      await new Promise((resolve) => setTimeout(resolve, CREDITS_POLL_MS));
    }
  }
  if (!entry.confirmed) throw new Error(`充值 ${entry.txId} 尚未到账，稍后使用 --reconcile 继续核对这笔交易。`);
  console.log(`充值已到账：${entry.txId}`);
}

main().catch((e) => {
  console.error('❌', e instanceof Error ? e.message : e);
  process.exit(1);
});
