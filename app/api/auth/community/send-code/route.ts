import { NextRequest, NextResponse } from "next/server";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { positiveLimit, takeQuota } from '@/src/lib/rate-limit/quota';
import { resolveClientIp } from '@/src/lib/rate-limit/client-ip';
import { sendSemiCode } from "@/src/lib/auth/semi-client";

/**
 * POST /api/auth/community/send-code
 * 转发短信验证码请求到 Semi API。无需登录（登录前的第一步）。
 *
 * P10-B P2-1：该端点每次调用花真钱（短信）。middleware 只按 IP 限流且 fail-open，
 * 换 IP 即可绕过 → 短信轰炸。这里补：
 *   ① E.164 手机号格式校验
 *   ② 按手机号维度独立限流（3 次/号/10 分钟）
 *   ②b 按来源 IP 独立限流（10 次/10 分钟、40 次/天），防一个人换号刷光全站每日额度；
 *       线下活动多人共用一个 WiFi 时仍够用
 *   ③ fail-CLOSED —— Upstash 未配置/调用失败宁可拒发也不裸奔（与全站 fail-open 相反）
 */

const E164 = /^\+?[1-9]\d{6,14}$/;

// 按手机号限流器（模块级单例）。未配置 Upstash → null，POST 里 fail-closed 拒绝。
let phoneLimiter: Ratelimit | null = null;
try {
  const url = process.env.UPSTASH_REDIS_REST_URL?.replace(/^["']+|["']+$/g, "").trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.replace(/^["']+|["']+$/g, "").trim();
  if (url && token) {
    phoneLimiter = new Ratelimit({
      redis: new Redis({ url, token }),
      limiter: Ratelimit.slidingWindow(3, "10 m"),
      analytics: false,
      prefix: "sms-phone",
    });
  } else {
    console.warn("[send-code] UPSTASH 未配置 → 短信端点将 fail-closed 拒绝");
  }
} catch (err) {
  console.error("[send-code] Upstash 初始化失败 → fail-closed:", err instanceof Error ? err.message : err);
  phoneLimiter = null;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const phone = (body.phone as string | undefined)?.trim();

    if (!phone || !E164.test(phone)) {
      return NextResponse.json({ error: "请输入有效的手机号" }, { status: 400 });
    }

    // 不做"是否注册"预检：get_by_handle 按用户名查，手机号用户改过 handle 会被误拦。
    // 无钱包的号码在验证码阶段由 getSemiUser 抛 SEMI_NOT_REGISTERED 引导注册。

    // fail-closed：短信花真钱，限流不可用宁可拒发也不裸奔
    if (!phoneLimiter) {
      return NextResponse.json({ error: "服务暂不可用，请稍后重试" }, { status: 503 });
    }
    try {
      const { success } = await phoneLimiter.limit(phone);
      if (!success) {
        return NextResponse.json(
          { error: "验证码请求过于频繁，请 10 分钟后再试" },
          { status: 429 },
        );
      }
    } catch (err) {
      console.error("[send-code] 限流调用失败 → fail-closed 拒绝:", err instanceof Error ? err.message : err);
      return NextResponse.json({ error: "服务暂不可用，请稍后重试" }, { status: 503 });
    }

    const { ip } = resolveClientIp(req.headers, {
      EDGE_PROXY_SECRET: process.env.EDGE_PROXY_SECRET,
      EDGE_PROXY_SECRET_PREVIOUS: process.env.EDGE_PROXY_SECRET_PREVIOUS,
    });
    for (const [max, seconds] of [[10, 600], [40, 86_400]] as const) {
      const byIp = await takeQuota(`sms-ip-${seconds}:${ip}`, max, seconds, false);
      if (!byIp.allowed) return NextResponse.json({
        code: byIp.unavailable ? 'SMS_UNAVAILABLE' : 'SMS_IP_LIMIT',
        error: byIp.unavailable ? '服务暂不可用，请稍后重试' : '当前网络请求验证码过多，请稍后再试',
      }, { status: byIp.unavailable ? 503 : 429, headers: { 'Retry-After': String(byIp.retryAfter) } });
    }

    const quota = await takeQuota('sms', positiveLimit(process.env.SMS_DAILY_BUDGET, 500), 86_400, false);
    if (!quota.allowed) return NextResponse.json({
      code: quota.unavailable ? 'SMS_UNAVAILABLE' : 'SMS_DAILY_LIMIT',
      error: quota.unavailable ? '服务暂不可用，请稍后重试' : '今日验证码额度已用完，北京时间早上 8 点恢复',
    }, { status: quota.unavailable ? 503 : 429, headers: { 'Retry-After': String(quota.retryAfter) } });
    await sendSemiCode(phone);
    return NextResponse.json({ result: "ok" });
  } catch (err) {
    console.error("POST /api/auth/community/send-code error:", err);
    return NextResponse.json(
      { error: "发送验证码失败，请稍后重试" },
      { status: 502 },
    );
  }
}
