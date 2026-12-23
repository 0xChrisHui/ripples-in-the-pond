import { NextRequest, NextResponse } from "next/server";
import { Ratelimit } from "@upstash/ratelimit";
import { localReviewBlocks } from '@/src/lib/runtime/local-review';
import { Redis } from "@upstash/redis";
import { resolveClientIp } from '@/src/lib/rate-limit/client-ip';

/**
 * 全局中间件 — 对成本敏感的 API 端点做 IP 限流
 *
 * 限流范围（会消耗 Gas 或发短信的端点）：
 *   /api/mint/*        — 铸造 NFT
 *   /api/auth/*        — 登录 / 发短信验证码
 *   /api/score/save    — 保存乐谱草稿
 *   /api/airdrop/*     — 空投触发
 *   /api/score-pack/status — 公开但每次要读多次链，防止耗尽 RPC 额度
 *
 * 不限流：
 *   /api/cron/*   — 已有 CRON_SECRET 保护
 *   /api/health   — 已有 CRON_SECRET 保护
 *   /api/ping     — 公开存活检查
 *   /api/tracks   — 公开只读
 *   /api/artist/* — 公开只读
 *   /api/sounds   — 公开只读
 *   /api/scores/* — 公开只读
 */

// 需要限流的路径前缀
const RATE_LIMITED_PREFIXES = [
  "/api/mint/",
  "/api/auth/",
  "/api/score/save",
  "/api/airdrop/",
  "/api/score-pack/status",
];

function shouldRateLimit(pathname: string): boolean {
  return RATE_LIMITED_PREFIXES.some((p) => pathname.startsWith(p));
}

// Upstash 未配置或初始化失败时跳过限流（不阻塞其他 API）
let ratelimit: Ratelimit | null = null;
try {
  const url = process.env.UPSTASH_REDIS_REST_URL?.replace(/^["']+|["']+$/g, "").trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.replace(/^["']+|["']+$/g, "").trim();
  if (!url || !token) {
    // 启动期观测：env vars 缺失
    console.warn(
      "[middleware] UPSTASH_REDIS_REST_URL / _TOKEN 未配置，限流已禁用（fail-open）",
    );
  } else {
    const redis = new Redis({ url, token });
    ratelimit = new Ratelimit({
      redis,
      // sliding window：每 IP 每 10 秒 60 次请求
      limiter: Ratelimit.slidingWindow(60, "10 s"),
      analytics: false,
    });
  }
} catch (err) {
  // 初始化失败 → fail open，不阻塞
  console.error(
    "[middleware] Upstash 初始化失败，限流已禁用:",
    err instanceof Error ? err.message : err,
  );
}

export async function middleware(req: NextRequest) {
  if (/^\/media\/[a-zA-Z0-9_-]{43}\/?$/i.test(req.nextUrl.pathname)) {
    // 同源媒体会转到外部 Blob；仅保留读音频所需头，登录凭据不能离开本站。
    const headers = new Headers();
    for (const key of ['host', 'accept', 'accept-encoding', 'range', 'if-range', 'if-none-match', 'if-modified-since']) {
      const value = req.headers.get(key);
      if (value !== null) headers.set(key, value);
    }
    return NextResponse.next({ request: { headers } });
  }
  const client = resolveClientIp(req.headers, {
    EDGE_PROXY_SECRET: process.env.EDGE_PROXY_SECRET,
    EDGE_PROXY_SECRET_PREVIOUS: process.env.EDGE_PROXY_SECRET_PREVIOUS,
  });
  const marked = (response: NextResponse) => {
    response.headers.set('x-pond-ip-source', client.source);
    return response;
  };
  const { pathname } = req.nextUrl;
  if (localReviewBlocks(pathname, req.method, process.env.LOCAL_REVIEW_ONLY === '1')) {
    return marked(NextResponse.json({ error: '本地只读验收：此操作需要另行授权并配置真实环境' }, { status: 503 }));
  }

  if (!shouldRateLimit(pathname)) {
    return marked(NextResponse.next());
  }

  if (!ratelimit) {
    // Upstash 未配置 → fail open，不阻塞
    return marked(NextResponse.next());
  }

  // 用 IP 作为限流 key
  const ip = client.ip;

  try {
    const { success, limit, remaining, reset } = await ratelimit.limit(ip);

    if (!success) {
      return marked(NextResponse.json(
        { error: "请求过于频繁，请稍后再试" },
        {
          status: 429,
          headers: {
            "Retry-After": String(Math.max(1, Math.ceil((reset - Date.now()) / 1000))),
            "X-RateLimit-Limit": limit.toString(),
            "X-RateLimit-Remaining": remaining.toString(),
            "X-RateLimit-Reset": reset.toString(),
          },
        },
      ));
    }

    const res = NextResponse.next();
    res.headers.set("X-RateLimit-Limit", limit.toString());
    res.headers.set("X-RateLimit-Remaining", remaining.toString());
    return marked(res);
  } catch (err) {
    // Upstash 调用失败 → fail open，但留日志供诊断
    console.error(
      "[middleware] 限流调用失败:",
      err instanceof Error ? err.message : err,
    );
    return marked(NextResponse.next());
  }
}

export const config = {
  matcher: ['/api/:path*', '/:media([mM][eE][dD][iI][aA])/:txid([a-zA-Z0-9_-]{43})'],
};
