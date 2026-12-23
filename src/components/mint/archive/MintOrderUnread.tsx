import { useTranslations } from 'next-intl';

/** 登录过期：重新读取没有用，直接给登录入口。 */
export function MintSignInAgain({ onSignIn }: { onSignIn: () => void }) {
  const t = useTranslations('selfMint'), ta = useTranslations('account');
  return <>
    <p className="self-mint-status__notice" role="alert">{t('signedOut')}</p>
    <div className="self-mint-status__actions"><button type="button" onClick={onSignIn}>{ta('signIn')}</button></div>
  </>;
}

/** 订单还没读到时的弹窗内容：读取中、读取失败可重试、登录过期可登录。 */
export default function MintOrderUnread({ error, signedOut, onRetry, onSignIn }: {
  error: string | null; signedOut: boolean; onRetry: () => void; onSignIn: () => void;
}) {
  const t = useTranslations('selfMint'), tc = useTranslations('common');
  return <><h2 id="self-mint-title">{t('progress')}</h2>
    {signedOut ? <MintSignInAgain onSignIn={onSignIn} /> : <>
      <p className="self-mint-status__loading" role="status">{error ?? t('loading')}</p>
      {error && <div className="self-mint-status__actions">
        <button type="button" onClick={onRetry}>{tc('retry')}</button></div>}
    </>}
  </>;
}
