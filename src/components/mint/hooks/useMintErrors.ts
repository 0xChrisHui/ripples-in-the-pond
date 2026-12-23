'use client';

import { useCallback, useState } from 'react';
import { MintBroadcastError } from '@/src/hooks/useEthereumScoreMint';
import { useServerText } from '@/src/i18n/use-server-text';
import { isUserRejection } from '@/src/i18n/server-text/pick';
import { useTranslations } from 'next-intl';

export type ViewErrorKey = 'readFailed' | 'gasFailed' | 'sendFailed' | 'recoverFailed' | 'releaseFailed'
  | 'rejected' | 'sentPending';
/** key：前端文案；server：服务端/钱包原文，只有看得懂的中文才会显示 */
export type ViewError = { key: ViewErrorKey; server?: string };

export function mintFailure(key: ViewErrorKey, caught: unknown): ViewError {
  if (isUserRejection(caught)) return { key: 'rejected' };
  if (caught instanceof MintBroadcastError) return { key: 'sentPending' };
  return { key, server: caught instanceof Error ? caught.message : undefined };
}

/** 读取错误与操作错误分开存：每 2 秒一次的自动刷新只清前者，拒签等提示会一直留到下次操作。 */
export function useMintErrors() {
  const t = useTranslations('selfMint');
  const serverText = useServerText();
  const [readError, setReadError] = useState<ViewError | null>(null);
  const [actionError, setActionError] = useState<ViewError | null>(null);
  const afterRead = useCallback((status: string) => {
    setReadError(null);
    // 链上已确认看到作品，之前的操作报错不再成立
    if (status === 'confirming' || status === 'success') setActionError(null);
  }, []);
  const errorText = (value: ViewError) => serverText(value.server, t(`errors.${value.key}`));
  return { readError, setReadError, actionError, setActionError, afterRead, errorText };
}
