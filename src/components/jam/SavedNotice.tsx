'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useAuth } from '@/src/hooks/useAuth';
import { DRAFT_FAILED_EVENT, DRAFT_SAVED_EVENT, DRAFT_TOO_LONG_EVENT } from '@/src/hooks/jam/useJamSession';
import { MINT_RECORDED_EVENT } from '@/src/lib/mint-notice';
import PondRouteLink from '../pond-shell/PondRouteLink';

const VISIBLE_MS = 8000;
const KINDS = {
  [DRAFT_SAVED_EVENT]: 'saved',
  [DRAFT_TOO_LONG_EVENT]: 'tooLong',
  [DRAFT_FAILED_EVENT]: 'failed',
  [MINT_RECORDED_EVENT]: 'collected',
} as const;
type Kind = (typeof KINDS)[keyof typeof KINDS];

/** 右上角保存提示：所有正式页面都能看到，整块可点（已登录去「我的音乐」，未登录打开登录）。 */
export default function SavedNotice() {
  const t = useTranslations('jam.notice');
  const { authenticated, openLoginModal } = useAuth();
  const [notice, setNotice] = useState<{ id: number; kind: Kind } | null>(null);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let sequence = 0;
    const handlers = Object.entries(KINDS).map(([name, kind]) => {
      const show = () => {
        clearTimeout(timer);
        setNotice({ id: ++sequence, kind });
        timer = setTimeout(() => setNotice(null), VISIBLE_MS);
      };
      window.addEventListener(name, show);
      return () => window.removeEventListener(name, show);
    });
    return () => { clearTimeout(timer); handlers.forEach((remove) => remove()); };
  }, []);

  if (!notice) return null;
  const { kind } = notice;
  const hint = kind === 'saved' ? t(authenticated ? 'savedHint' : 'savedSignInHint') : t(`${kind}Hint`);
  const style = 'block max-w-[min(20rem,calc(100vw-2.5rem))] rounded-lg border border-white/10 bg-black/70 px-4 py-3 text-left backdrop-blur-md';
  const body = <>
    <strong className="block text-[13px] font-medium text-white/90">{t(kind)}</strong>
    <span className="mt-1 block text-xs text-white/65">{hint}</span>
  </>;
  return (
    <div key={notice.id} role="status" data-saved-notice={kind}
      className="fixed right-5 top-16 z-[55] animate-jam-toast-slide" style={{ animationDuration: `${VISIBLE_MS}ms` }}>
      {kind === 'failed' ? <div className={style}>{body}</div>
        : authenticated ? <PondRouteLink href="/me" className={style} onClick={() => setNotice(null)}>{body}</PondRouteLink>
          : <button type="button" className={style} onClick={() => { setNotice(null); openLoginModal(); }}>{body}</button>}
    </div>
  );
}
