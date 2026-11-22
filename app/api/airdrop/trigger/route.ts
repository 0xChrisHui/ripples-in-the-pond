import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/src/lib/supabase";
import { verifyAdminToken } from "@/src/lib/auth/admin-auth";
import type { TriggerAirdropRequest } from "@/src/types/airdrop";

/**
 * POST /api/airdrop/trigger
 * 管理员触发空投：创建轮次 → 快照参与者 → 标记 ready
 *
 * 鉴权（Phase 6 D2 改）：Authorization: Bearer <ADMIN_TOKEN>
 *   旧 ?token=xxx 已弃用，runbook / 运维脚本需同步改。
 *
 * 请求体：{ round: number, title: string }
 *
 * 参与者快照逻辑：
 *   从 chain_events 的 Transfer 事件计算每个 tokenId 的当前 owner
 *   去重后得到唯一 wallet 列表（含站外地址）
 */
export async function POST(req: NextRequest) {
  if (!verifyAdminToken(req)) {
    return NextResponse.json({ error: "无效的 admin token" }, { status: 401 });
  }

  try {
    const body = (await req.json()) as TriggerAirdropRequest;
    const { round, title } = body;

    if (!round || !title) {
      return NextResponse.json(
        { error: "缺少 round 或 title" },
        { status: 400 },
      );
    }

    const scoreContract = process.env.NEXT_PUBLIC_SCORE_NFT_ADDRESS?.toLowerCase();
    if (!scoreContract || !/^0x[0-9a-f]{40}$/.test(scoreContract)) throw new Error('Score 合约地址未配置');
    const { data, error } = await supabaseAdmin.rpc('publish_airdrop_round_from_score_holders', {
      p_round: round, p_title: title, p_score_contract: scoreContract,
    });
    if (error?.code === "23505") {
      return NextResponse.json({ error: `第 ${round} 轮空投已存在` }, { status: 409 });
    }
    if (error) throw error;
    return NextResponse.json({
      result: "ok",
      roundId: data.id,
      recipientCount: data.wallets.length,
      wallets: data.wallets,
    });
  } catch (err) {
    console.error("POST /api/airdrop/trigger error:", err);
    return NextResponse.json(
      { error: "触发空投失败" },
      { status: 500 },
    );
  }
}
