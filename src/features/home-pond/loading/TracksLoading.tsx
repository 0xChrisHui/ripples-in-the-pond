import { useTranslations } from 'next-intl';
import './tracks-loading.css';

/** 曲目页脚本下载期间的骨架；不带 data-track-surface，转场仍等真实页面就绪才揭幕。 */
export default function TracksLoading() {
  const t = useTranslations('loading');
  return (
    <main className="tracks-loading" data-p11-theme="pond" aria-busy="true">
      <div className="tracks-loading__copy" aria-hidden="true">
        <span className="tracks-loading__number" />
        <span className="tracks-loading__line" />
        <span className="tracks-loading__line tracks-loading__line--short" />
        <span className="tracks-loading__button" />
      </div>
      <span className="tracks-loading__circle" aria-hidden="true" />
      <p className="tracks-loading__text" role="status">{t('tracks')}</p>
    </main>
  );
}
