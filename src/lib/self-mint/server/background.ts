import 'server-only';

import { randomUUID } from 'node:crypto';
import { supabaseAdmin } from '@/src/lib/supabase';
import { safeMessage } from '@/src/lib/score-pack/redact';
import { runNextSelfMintAssetJob } from '../asset-job';
import type { SelfMintOrderRow } from '../order';
import { settleClaimedSelfMintOrder } from './reconcile-job';

const EVERY_MINUTES = 5;

/** 认领并核对一笔有发送痕迹的订单；没有待核对订单时只花一次数据库查询。 */
export async function runNextSelfMintReconcileJob() {
  const owner = randomUUID();
  const { data, error } = await supabaseAdmin.rpc('claim_score_self_mint_reconcile_job', {
    p_owner: owner, p_lease_minutes: 5,
  });
  if (error) throw new Error('对账任务领取失败');
  const row = (Array.isArray(data) ? data[0] : data) as SelfMintOrderRow | undefined;
  return row ? settleClaimedSelfMintOrder(row, owner) : { processed: 0 as const };
}

/**
 * ETH 唱片的后台恢复，挂在每分钟的 process-mint-queue 上，不需要单独登记调度。
 * 每 5 分钟才跑一轮：资产失败 5 次就转人工，间隔太短会在一次短暂断网里用完次数；
 * 长期待核对的订单也不必每分钟读链。两个任务各自独立，互不影响，也不影响主流程。
 */
export async function runSelfMintBackground(now = new Date()): Promise<void> {
  if (now.getUTCMinutes() % EVERY_MINUTES !== 0) return;
  const jobs = [['reconcile', runNextSelfMintReconcileJob], ['assets', runNextSelfMintAssetJob]] as const;
  for (const [name, job] of jobs) {
    try {
      await job();
    } catch (error) {
      console.error(`[self-mint-background] ${name} failed:`, safeMessage(error));
    }
  }
}
