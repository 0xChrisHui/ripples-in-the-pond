import { randomUUID } from 'node:crypto';
import { supabaseAdmin } from '@/src/lib/supabase';
import type { PackOrderRow } from '@/src/lib/score-pack/orders';
import { promoteOpIntents } from './intents';
import { reconcileOrder, sendSponsoredOrder } from './steps';

function load(query: ReturnType<typeof base>) {
  return query.then(({ data, error }) => {
    if (error) throw error;
    return (data ?? []) as PackOrderRow[];
  });
}
function base(statuses: string[]) {
  return supabaseAdmin.from('score_pack_orders').select('*').in('status', statuses);
}

async function reconcileNext(order: PackOrderRow) {
  // 等待中的订单也要轮转，两个 cron 同时选中一笔时只让先更新的一方对账。
  const updatedAt = new Date(Math.max(Date.now(), Date.parse(order.updated_at) + 1)).toISOString();
  const { data, error } = await supabaseAdmin.from('score_pack_orders').update({ updated_at: updatedAt })
    .eq('id', order.id).eq('status', order.status).eq('updated_at', order.updated_at)
    .select('id').maybeSingle();
  if (error) throw error;
  return data ? reconcileOrder(order) : 'skipped';
}

export type CycleOptions = {
  /** 每类订单每轮最多处理几单；嵌入每分钟入口时用 1，避免超出函数时限 */
  batch: number;
  /** 本轮绝对截止时间；每次广播都单独检查。 */
  deadline?: number;
};

/** 对账（只读链）+ 意图转订单 + OP 代付发送。发送与 Score / 素材 / Pond Echo 共用全局串行锁。 */
export async function runScorePackCycle({ batch, deadline = Date.now() + 25_000 }: CycleOptions): Promise<Record<string, unknown>> {
  const summary: Record<string, number> = {};
  const bump = (key: string) => { summary[key] = (summary[key] ?? 0) + 1; };
  const intents = await promoteOpIntents(batch);
  const active = await load(base(['awaiting_wallet', 'unsent', 'submitted_unknown', 'confirming', 'queued'])
    .order('updated_at').order('created_at').order('id').limit(batch));
  for (const order of active) bump(await reconcileNext(order).catch(() => 'failed'));

  const now = new Date().toISOString();
  const queued = await load(base(['queued']).or(`next_attempt_at.is.null,next_attempt_at.lte.${now}`)
    .eq('mode', 'op_sponsored').order('created_at').limit(batch));
  for (const order of queued) {
    if (deadline - Date.now() < 15_000) break;
    bump(await sendSponsoredOrder(order, randomUUID(), deadline));
  }
  return { intents, ...summary };
}
