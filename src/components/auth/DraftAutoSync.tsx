'use client';

import { useEffect, useRef } from 'react';
import { useAuth } from '@/src/hooks/useAuth';
import { getDrafts } from '@/src/lib/draft-store';

/**
 * 全站常驻：只要已登录且本机有草稿，就在后台把草稿传到服务端。
 * 未登录用户在首页录完、登录后，等他走到 /me 时铸造按钮多半已就绪。
 * 逻辑按需加载，没有草稿时不下载任何额外代码；上传去重由 draft-sync 内部保证。
 */
export default function DraftAutoSync() {
  const { ready, authenticated, authSource, userId, getAccessToken } = useAuth();
  const tokenRef = useRef(getAccessToken);
  useEffect(() => { tokenRef.current = getAccessToken; });

  useEffect(() => {
    if (!ready || !authenticated || !authSource || !userId) return;
    let cancelled = false;
    let running = false;
    let rerun = false;
    const run = async () => {
      if (running) { rerun = true; return; }
      if (cancelled || !getDrafts().length) return;
      running = true;
      try {
        const { syncDraftsInBackground } = await import('@/src/hooks/me/archive/background-sync');
        if (!cancelled) {
          await syncDraftsInBackground({
            identity: { authSource, userId },
            getToken: () => tokenRef.current(),
            active: () => !cancelled,
          });
        }
      } catch (error) {
        console.error('后台上传草稿失败，稍后在「我的」页重试:', error);
      } finally {
        running = false;
        if (rerun && !cancelled) { rerun = false; void run(); }
      }
    };
    void run();
    window.addEventListener('jam:draft-saved', run);
    return () => {
      cancelled = true;
      window.removeEventListener('jam:draft-saved', run);
    };
  }, [ready, authenticated, authSource, userId]);

  return null;
}
