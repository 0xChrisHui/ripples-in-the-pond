import { supabaseAdmin } from "@/src/lib/supabase";
import { operatorWalletClient, publicClient } from "@/src/lib/chain/operator-wallet";
import { AIRDROP_NFT_ADDRESS, AIRDROP_NFT_ABI } from "@/src/lib/chain/contracts";
import { sendAlert } from "@/src/lib/alerts/resend";
import { broadcastOperator } from "@/src/lib/chain/broadcast/operator";
import { guardedWallet } from "@/src/lib/chain/broadcast/guarded-wallet";
import { isRpcOutage } from "@/src/lib/chain/broadcast/rpc-error";
import { redact } from "@/src/lib/score-pack/redact";

/**
 * 空投队列状态机 steps（route.ts 只保留 GET 编排；P10-B P1-4 让位拆出）：
 *   tryConfirmMinting — 有 tx_hash 查链上 → 完成或回退
 *   trySendNew        — 抢 pending + 发 tx + 存 hash
 *   maybeFinishRound  — 无 pending/minting 剩余则收尾轮次
 */

const STUCK_TIMEOUT_MS = 3 * 60 * 1000;
// P1-4：有 tx_hash 但 receipt 超 15 分钟不出 → 僵尸 tx，转 manual_review
const PENDING_TX_TIMEOUT_MS = 15 * 60 * 1000;
// P1-5：链上 revert 重试上限（对齐 mint/score 队列）
const MAX_RETRY = 3;
const TRANSFER_TOPIC = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";

/** minting 行转终局 manual_review + 邮件告警（P2-4）。CAS 校验仍是 minting 防重复标。 */
async function markManualReview(recipientId: string, reason: string) {
  await supabaseAdmin
    .from("airdrop_recipients")
    .update({ status: "failed", failure_kind: "manual_review", updated_at: new Date().toISOString() })
    .eq("id", recipientId)
    .eq("status", "minting");
  console.error(`[process-airdrop] manual_review recipient=${recipientId}: ${reason}`);
  // 等邮件发完再返回，否则 Vercel 冻结实例会丢告警。
  await sendAlert({
    subject: "airdrop_recipients manual_review",
    body: [`recipientId: ${recipientId}`, `reason: ${reason}`].join("\n"),
  });
}

/** 查 minting 记录 → 有 tx_hash 查链上 → 完成或回退 */
export async function tryConfirmMinting() {
  const { data: item } = await supabaseAdmin
    .from("airdrop_recipients")
    .select("id, tx_hash, wallet_address, updated_at, mint_attempted_at, retry_count")
    .eq("status", "minting")
    .order("updated_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (!item) return null;

  if (!item.tx_hash) {
    // P3-6：无 attempted 戳 = 崩溃在发 tx 之前（stamp 在 writeContract 前一步）→ 安全 reset 重试
    if (!item.mint_attempted_at) {
      await resetToPending(item.id, item.retry_count);
      return { result: "reset_before_send", recipientId: item.id };
    }
    // 有戳无 hash = 可能已发但 DB 没记 → 不能 reset（会重复空投），超时保守判 manual_review
    const age = Date.now() - new Date(item.mint_attempted_at).getTime();
    if (age > STUCK_TIMEOUT_MS) {
      await markManualReview(item.id, `attempted 无 tx_hash 已 ${age}ms — 链上状态未知，需核查 operator tx 历史`);
      return { result: "stuck_needs_review", recipientId: item.id };
    }
    return null;
  }

  try {
    const receipt = await publicClient.getTransactionReceipt({
      hash: item.tx_hash as `0x${string}`,
    });
    if (receipt.status === "success") {
      const tokenId = parseTokenId(receipt.logs);
      // CAS 防并发重复标 success
      await supabaseAdmin
        .from("airdrop_recipients")
        .update({
          status: "success",
          token_id: tokenId,
          updated_at: new Date().toISOString(),
        })
        .eq("id", item.id)
        .eq("status", "minting");
      return { result: "confirmed", recipientId: item.id, txHash: item.tx_hash, tokenId };
    }
    // 链上 revert → 安全回退重试（tx 已结束）
    await resetToPending(item.id, item.retry_count);
    return { result: "chain_failed", recipientId: item.id };
  } catch (error) {
    // 节点断线只说明没查到，不算交易超时。
    if (isRpcOutage(error)) throw error;
    // receipt 还没出来。P1-4：以 mint_attempted_at 为锚，超 15min 判僵尸 tx → manual_review；
    // 否则 touch updated_at 让队首轮转
    const anchor = item.mint_attempted_at
      ? new Date(item.mint_attempted_at).getTime()
      : new Date(item.updated_at).getTime();
    if (Date.now() - anchor > PENDING_TX_TIMEOUT_MS) {
      await markManualReview(item.id, `tx ${item.tx_hash} pending >15min no receipt`);
      return { result: "pending_timeout_review", recipientId: item.id };
    }
    await supabaseAdmin
      .from("airdrop_recipients")
      .update({ updated_at: new Date().toISOString() })
      .eq("id", item.id);
    return null;
  }
}

/** 抢一条 pending → 发交易 → 存 tx_hash → 返回 */
export async function trySendNew(roundId: string, holder: string, deadline: number) {
  const { data: recipient } = await supabaseAdmin
    .from("airdrop_recipients")
    .select("id, wallet_address")
    .eq("round_id", roundId)
    .eq("status", "pending")
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (!recipient) return null;

  // CAS：pending → minting（不盖 mint_attempted_at，留给发送前独立一步 → P3-6 空判可辨"崩在发送前"）
  const { data: claimed } = await supabaseAdmin
    .from("airdrop_recipients")
    .update({ status: "minting", updated_at: new Date().toISOString() })
    .eq("id", recipient.id)
    .eq("status", "pending")
    .select("id")
    .maybeSingle();

  if (!claimed) return null;

  const patch = async (values: Record<string, unknown>, expected: Record<string, string | null>) => {
    let query = supabaseAdmin.from("airdrop_recipients")
      .update({ ...values, updated_at: new Date().toISOString() }).eq("id", recipient.id).eq("status", "minting");
    for (const [key, value] of Object.entries(expected)) query = value === null ? query.is(key, null) : query.eq(key, value);
    const { data, error } = await query.select("id").maybeSingle();
    if (error) throw error;
    return Boolean(data);
  };
  let txHash: `0x${string}` | undefined;
  try {
    // 与其他铸造队列共用同一套广播保护：先存哈希再发送，回包丢失也不会重复空投。
    const result = await broadcastOperator(operatorWalletClient.account.address, {
      stamp: () => patch({ mint_attempted_at: new Date().toISOString() }, { mint_attempted_at: null }),
      unstamp: async () => { await patch({ mint_attempted_at: null }, { tx_hash: null }); },
      send: (beforeRaw) => guardedWallet(operatorWalletClient.account, operatorWalletClient.chain, async (hash) => {
        if (!await patch({ tx_hash: hash }, { tx_hash: null })) throw new Error("空投哈希未能登记，停止发送");
        try { await beforeRaw(hash); } catch (error) {
          await patch({ tx_hash: null }, { tx_hash: hash });
          throw error;
        }
      }).writeContract({
        address: AIRDROP_NFT_ADDRESS, abi: AIRDROP_NFT_ABI, functionName: "mint",
        args: [recipient.wallet_address as `0x${string}`],
      }),
      save: async (hash) => { txHash = hash; },
    }, deadline, holder);
    if (result === "blocked") {
      await patch({ status: "pending" }, { mint_attempted_at: null, tx_hash: null });
      return { result, recipientId: recipient.id };
    }
  } catch (err) {
    // 交易可能已经广播：留在 minting，由下一轮按哈希核对，不在这里重置。
    console.error("[process-airdrop] chain send failed, left in minting:", redact(err instanceof Error ? err.message : String(err)));
    return { result: "send_failed", recipientId: recipient.id };
  }
  return { result: "sent", recipientId: recipient.id, txHash };
}

function parseTokenId(
  logs: readonly { address: string; topics: readonly `0x${string}`[] }[],
): number | null {
  // P3-12：只信 AIRDROP_NFT_ADDRESS 出的 Transfer（对齐 score _shared.ts，避免误匹配其它 event）
  const log = logs.find(
    (l) =>
      l.topics.length >= 4 &&
      l.topics[0] === TRANSFER_TOPIC &&
      l.address.toLowerCase() === AIRDROP_NFT_ADDRESS.toLowerCase(),
  );
  const raw = log?.topics[3] ? parseInt(log.topics[3], 16) : null;
  return raw != null && !isNaN(raw) ? raw : null;
}

async function resetToPending(recipientId: string, retryCount: number) {
  // P1-5：超 MAX_RETRY 转终局 manual_review，不再无限重试
  if (retryCount + 1 >= MAX_RETRY) {
    await markManualReview(recipientId, `retry 耗尽(${retryCount + 1}/${MAX_RETRY})`);
    return;
  }
  await supabaseAdmin
    .from("airdrop_recipients")
    .update({ status: "pending", tx_hash: null, mint_attempted_at: null, retry_count: retryCount + 1, updated_at: new Date().toISOString() })
    .eq("id", recipientId);
}

export async function maybeFinishRound(roundId: string) {
  const { count, error } = await supabaseAdmin
    .from("airdrop_recipients")
    .select("id", { count: "exact", head: true })
    .eq("round_id", roundId)
    .in("status", ["pending", "minting"]);

  // 查询失败时 count 也是空，不能当成“全部发完”提前收尾。
  if (error || count === null) throw new Error(`空投剩余人数读取失败：${error?.message ?? "无计数"}`);
  if (count === 0) {
    await supabaseAdmin
      .from("airdrop_rounds")
      .update({ status: "done" })
      .eq("id", roundId);
  }
}
