import type { Metadata } from "next";
import { Geist, Geist_Mono, Cormorant_Garamond, Azeret_Mono, Modak } from "next/font/google";
import Providers from "@/src/components/Providers";
import UmamiAnalytics from "@/src/components/common/UmamiAnalytics";
import { POND_NIGHT_BACKGROUND } from "@/src/components/pond-gl-test3/presentation/pond-night";
import { LANG_BOOT_SCRIPT } from "@/src/i18n/locale";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
  preload: true,
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
  preload: true,
});

// Phase 6 B2.1 — sound-spheres 视觉系统字体（serif 用于 logo / mono 用于节点 label）
const cormorant = Cormorant_Garamond({
  variable: "--font-cormorant",
  weight: ["300", "600"],
  style: "normal",
  subsets: ["latin"],
  display: "swap",
  preload: true,
});

const azeretMono = Azeret_Mono({
  variable: "--font-azeret",
  weight: ["300", "400"],
  subsets: ["latin"],
  display: "swap",
  preload: true,
});

// Phase 6 B6 — 球内嵌数字 badge 用气球字 Modak（艺术家 demo 5 球数字代号）
const modak = Modak({
  variable: "--font-modak",
  weight: "400",
  subsets: ["latin"],
  display: "swap",
  preload: false,
});

const DESCRIPTION = "在水塘中共同演奏，并把一次声音相遇保存为永久唱片。";
// 分享到微信、X 等处时的大图；唱片页有自己的分享图，会覆盖这里。
const SHARE_IMAGE = { url: "https://pond-ripple.xyz/share/pond-share.jpg", width: 1200, height: 630, alt: "Ripples in the Pond" };

export const metadata: Metadata = {
  title: "Ripples in the Pond",
  description: DESCRIPTION,
  openGraph: { type: "website", siteName: "Ripples in the Pond", title: "Ripples in the Pond", description: DESCRIPTION, images: [SHARE_IMAGE] },
  twitter: { card: "summary_large_image", images: [SHARE_IMAGE.url] },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const walletLoginMode = process.env.EXTERNAL_WALLET_LOGIN_MODE;
  const externalWalletLoginEnabled = walletLoginMode === 'live' || walletLoginMode === 'allowlist';
  return (
    // suppressHydrationWarning 仅压制 html/body 根节点 — 处理浏览器扩展（NeonLingo / Monica AI 之类）
    // 在 React hydrate 前往 html/body 注入 CSS 变量或 data 属性导致的 hydration mismatch；
    // 子树的真实 hydration bug 仍会正常报警。
    // P19：lang 在服务端固定 zh-CN（页面保持静态），英文 cookie 由 <head> 内联脚本在首帧前改成 en。
    <html lang="zh-CN" className={`${geistSans.variable} ${geistMono.variable} ${cormorant.variable} ${azeretMono.variable} ${modak.variable}`} suppressHydrationWarning style={{ background: POND_NIGHT_BACKGROUND, backgroundColor: "#010303" }}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: LANG_BOOT_SCRIPT }} />
      </head>
      <body
        suppressHydrationWarning
        className="antialiased"
      >
        <Providers externalWalletLoginEnabled={externalWalletLoginEnabled}>{children}</Providers>
        <UmamiAnalytics />
      </body>
    </html>
  );
}
