import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import ArchiveEmpty from './ArchiveEmpty';

type Props = {
  id: string;
  title: string;
  count: number | null;
  loading: boolean;
  refreshing?: boolean;
  error?: string | null;
  warning?: string | null;
  /** 缓存中的收藏记录正在核对持有人（原先靠比对 warning 文字判断，改成显式状态以便多语言） */
  checkingOwner?: boolean;
  onRetry?: () => void;
  emptyDescription: string;
  page?: number;
  pageCount?: number;
  onPageChange?: (page: number) => void;
  children: ReactNode;
};

/** 档案分区独立呈现加载、刷新、错误和空态，不让单区故障遮住其他记录。 */
export default function ArchiveSection({
  id,
  title,
  count,
  loading,
  refreshing = false,
  error = null,
  warning = null,
  checkingOwner = false,
  onRetry,
  emptyDescription,
  page = 0,
  pageCount = 1,
  onPageChange,
  children,
}: Props) {
  const t = useTranslations('me.archive');
  const tc = useTranslations('common');
  const isEmpty = !loading && !error && count === 0;
  // 读取失败又没有缓存：数量未知，正文直接说明并给重试，不藏在折叠里
  const unreadable = !loading && Boolean(error) && count == null;
  const detail = checkingOwner
    ? (error ? t('checkingDetailWithError', { error }) : t('checkingDetail')) : error ?? warning;
  // 展开状态的身份只随提示类型变化；用文案当 key 会让切换语言时已展开的说明被收起
  const detailKind = checkingOwner ? 'checking' : error ? 'error' : 'warning';
  const status = error ? t('statusError') : checkingOwner ? t('statusChecking') : warning ? t('statusWarning')
    : refreshing ? t('statusRefreshing') : '';

  return (
    <section className="archive-section" aria-labelledby={`${id}-title`}
      data-archive-section={id} data-archive-page={page}>
      <header className="archive-section__header">
        <h2 id={`${id}-title`}>{title}</h2>
        <span aria-label={count == null ? t(unreadable ? 'countUnknown' : 'countLoading', { title }) : t('count', { title, count })}>
          {count == null ? '—' : count}
        </span>
        <div className="archive-section__status">
          <span className="archive-section__announcement" aria-live="polite" aria-atomic="true">{status}</span>
          {detail && !unreadable && (
            <details className="archive-section__details" key={detailKind}>
              <summary aria-label={t('detailsLabel', { status })}>{t('details', { status })}</summary>
              <div className="archive-section__notice">
                <p>{detail}</p>
                {error && onRetry && <button type="button" onClick={onRetry}>{tc('retry')}</button>}
              </div>
            </details>
          )}
          {(!detail || unreadable) && <span aria-hidden="true">{status}</span>}
        </div>
      </header>
      <div className="archive-section__body">{children}</div>
      {unreadable && (
        <ArchiveEmpty compact title={t('unreadableTitle')} description={t('unreadableDescription')}
          action={onRetry && <button type="button" onClick={onRetry}>{tc('retry')}</button>} />
      )}
      {isEmpty && (
        <ArchiveEmpty
          compact
          title={t('emptyTitle', { title })}
          description={emptyDescription}
        />
      )}
      {pageCount > 1 && onPageChange && (
        <nav className="archive-section__pagination" aria-label={t('pagination', { title })}>
          <button type="button" disabled={page === 0} onClick={() => onPageChange(page - 1)}>{t('prev')}</button>
          <span>{page + 1} / {pageCount}</span>
          <button type="button" disabled={page >= pageCount - 1} onClick={() => onPageChange(page + 1)}>{t('next')}</button>
        </nav>
      )}
    </section>
  );
}
