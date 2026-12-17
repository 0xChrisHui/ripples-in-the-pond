'use client';

import { useCallback, useRef, useState } from 'react';

type Params = {
  pendingScoreId?: string;
  /** 服务端已知的勾选状态；undefined 表示尚未读到。 */
  packWanted?: boolean;
  getAccessToken: () => Promise<string | null>;
};

/**
 * 6551 开包勾选：点击即时生效（乐观），写库在后台串行进行、以最后一次点击为准。
 * 铸造按钮不再因为写库而变灰，而是点击时 `settle()` 等写库收尾，确保意图先于铸造落库。
 */
export function usePackIntent({ pendingScoreId, packWanted, getAccessToken }: Params) {
  const [override, setOverride] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const desired = useRef<boolean | null>(null);
  const confirmed = useRef<boolean | null>(null);
  const job = useRef<Promise<boolean> | null>(null);

  const write = useCallback(async (): Promise<boolean> => {
    try {
      const token = await getAccessToken();
      if (!token || !pendingScoreId) throw new Error('unauthenticated');
      let sent: boolean | null;
      do {
        sent = desired.current;
        const response = await fetch('/api/score-pack/intent', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ pendingScoreId, wanted: sent }),
        });
        if (!response.ok) throw new Error('intent');
        confirmed.current = sent;
      } while (sent !== desired.current);
      return true;
    } catch {
      desired.current = confirmed.current;
      setOverride(confirmed.current);
      setError(true);
      return false;
    } finally {
      job.current = null;
      setSaving(false);
    }
  }, [getAccessToken, pendingScoreId]);

  const toggle = useCallback((next: boolean) => {
    if (!pendingScoreId) return;
    desired.current = next;
    setOverride(next);
    setError(false);
    if (job.current) return;
    setSaving(true);
    job.current = write();
  }, [pendingScoreId, write]);

  /** 有写库在进行时返回其结果（成功与否）；没有则返回 null，调用方可同步继续。 */
  const settle = useCallback(() => job.current, []);

  return { wanted: override ?? packWanted ?? false, saving, error, toggle, settle };
}
