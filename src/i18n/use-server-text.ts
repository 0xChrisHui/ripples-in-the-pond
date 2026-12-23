'use client';

import { useCallback } from 'react';
import { useTranslations } from 'next-intl';
import { useLocaleSwitch } from './LocaleProvider';
import { pickServerText } from './server-text/pick';

/**
 * 服务器返回的报错原文目前是中文（API 错误码改造在 P19 Step 7）。
 * 中文模式只显示看得懂的中文原文；英文技术原文、英文模式一律改用前端文案。
 */
export function useServerText() {
  const { locale } = useLocaleSwitch();
  const t = useTranslations('common');
  return useCallback(
    (serverText: string | null | undefined, fallback: string) => pickServerText({
      locale, serverText, fallback, rejected: t('walletRejected'),
    }),
    [locale, t],
  );
}
