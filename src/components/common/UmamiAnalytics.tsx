import Script from "next/script";

// Umami 访问统计。未配置 NEXT_PUBLIC_UMAMI_WEBSITE_ID 时不渲染任何东西，
// 所以本地开发 / 预览环境默认不上报；只在生产环境变量里填 ID 才启用。
const WEBSITE_ID = process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID?.trim();
const SCRIPT_SRC =
  process.env.NEXT_PUBLIC_UMAMI_SCRIPT_URL?.trim() || "https://cloud.umami.is/script.js";
// 可选：逗号分隔的域名白名单，只统计这些域名的访问（防止预览域名混入数据）
const DOMAINS = process.env.NEXT_PUBLIC_UMAMI_DOMAINS?.trim();

export default function UmamiAnalytics() {
  if (!WEBSITE_ID) return null;
  return (
    <Script
      src={SCRIPT_SRC}
      data-website-id={WEBSITE_ID}
      data-domains={DOMAINS || undefined}
      strategy="afterInteractive"
    />
  );
}
