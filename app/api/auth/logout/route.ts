import { NextRequest, NextResponse } from 'next/server';
import { revokeJwt, verifyJwt } from '@/src/lib/auth/jwt';

/** POST /api/auth/logout：让本站签发的登录凭证立即失效；Privy 登录由 Privy 自己注销。 */
export async function POST(req: NextRequest) {
  try {
    const header = req.headers.get('authorization');
    const payload = header?.startsWith('Bearer ') ? await verifyJwt(header.slice(7)) : null;
    // 凭证本就无效时也算退出成功，不暴露原因。
    if (payload) await revokeJwt(payload.jti);
    return NextResponse.json({ result: 'ok' });
  } catch (error) {
    console.error('POST /api/auth/logout error:', error instanceof Error ? error.message : error);
    return NextResponse.json({ error: '退出未完全完成，请稍后重试' }, { status: 503 });
  }
}
