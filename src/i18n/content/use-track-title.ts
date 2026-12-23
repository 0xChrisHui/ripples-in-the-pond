'use client';

import { useCallback } from 'react';
import { useTranslations } from 'next-intl';

/** 原曲的标题就是编号，单独一个数字看不懂：显示成“原曲 2”；其他标题原样返回。 */
export function useTrackTitle() {
  const t = useTranslations('player');
  return useCallback((title: string) => (/^\d+$/.test(title) ? t('trackLabel', { title }) : title), [t]);
}
