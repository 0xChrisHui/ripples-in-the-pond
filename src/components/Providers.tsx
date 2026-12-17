'use client';

import { PrivyProvider } from '@privy-io/react-auth';
import { privyConfig } from '@/src/lib/auth/privy';
import { PlayerProvider } from '@/src/components/player/PlayerProvider';
import BottomPlayer from '@/src/components/player/BottomPlayer';
import LoginModal from '@/src/components/auth/LoginModal';
import DraftAutoSync from '@/src/components/auth/DraftAutoSync';
import NavigationFeedback from '@/src/components/navigation/NavigationFeedback';
import LocaleProvider from '@/src/i18n/LocaleProvider';
import MintStatusPrefetch from '@/src/components/music-catalog/claim/MintStatusPrefetch';

/**
 * 全局 Provider 包装层
 * layout.tsx 是 Server Component，不能直接用 PrivyProvider，
 * 所以抽成这个 client component 中转
 *
 * Phase 7 Track B B2：挂全站登录 modal（两 tab：Privy 邮箱 / Semi 社区钱包）
 * P19：最外层套语言 provider，登录弹窗与播放器也在其内，切换语言时只有用到文案的组件重渲染
 */
export default function Providers({ children, externalWalletLoginEnabled }: {
  children: React.ReactNode;
  externalWalletLoginEnabled: boolean;
}) {
  return (
    <LocaleProvider>
      <PrivyProvider
        appId={process.env.NEXT_PUBLIC_PRIVY_APP_ID!}
        config={privyConfig}
      >
        <PlayerProvider>
          {children}
          <NavigationFeedback />
          <MintStatusPrefetch />
          <DraftAutoSync />
          <BottomPlayer />
          <LoginModal externalWalletLoginEnabled={externalWalletLoginEnabled} />
        </PlayerProvider>
      </PrivyProvider>
    </LocaleProvider>
  );
}
