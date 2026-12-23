import 'server-only';
import { supabaseAdmin } from '@/src/lib/supabase';

const TIMEOUT_MS = 3_000;
const ADDRESS_RE = /^0x[0-9a-fA-F]{40}$/;

/**
 * 按制作队列编号查作者钱包地址（只读，站内记录，不是链上数据）。
 * 只用队列编号查，不按 tokenId 猜：测试链队列可能有相同编号。
 * 查不到或超时返回 null，唱片页照常打开，作者一栏显示“未记录”。
 */
export async function findScoreCreator(queueId: string | null): Promise<string | null> {
  if (!queueId) return null;
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  try {
    const queue = await supabaseAdmin.from('score_nft_queue').select('user_id')
      .eq('id', queueId).abortSignal(signal).maybeSingle();
    if (queue.error) throw queue.error;
    const userId = queue.data?.user_id;
    if (typeof userId !== 'string') return null;
    const user = await supabaseAdmin.from('users').select('evm_address')
      .eq('id', userId).abortSignal(signal).maybeSingle();
    if (user.error) throw user.error;
    const address = user.data?.evm_address;
    return typeof address === 'string' && ADDRESS_RE.test(address) ? address : null;
  } catch (error) {
    console.error('[score-source] 作者地址读取失败，按未记录显示', { queueId, error });
    return null;
  }
}
