import { verifyCronSecret } from '@/src/lib/auth/cron-auth';
import { safeMessage } from '@/src/lib/score-pack/redact';
import { runNextSelfMintReconcileJob } from '@/src/lib/self-mint/server/background';

/** 手动入口；日常由 process-mint-queue 每 5 分钟顺带执行。 */
export async function GET(request: Request) {
  if (!verifyCronSecret(request)) return Response.json({ error: '无效的 secret' }, { status: 401 });
  try {
    return Response.json({ result: 'ok', ...await runNextSelfMintReconcileJob() });
  } catch (error) {
    console.error('[self-mint-reconcile]', safeMessage(error));
    return Response.json({ error: '对账失败', code: 'RECONCILE_FAILED' }, { status: 500 });
  }
}
