'use client';

// Umami 自定义事件的小工具。Umami 脚本没加载（未配置 NEXT_PUBLIC_UMAMI_WEBSITE_ID）时，
// window.umami 不存在，这里直接什么都不做。

type UmamiTracker = { track: (name: string, data?: Record<string, string>) => void };

declare global {
  interface Window {
    umami?: UmamiTracker;
  }
}

/** 每次调用都上报一次，例如每次登录。 */
export function trackEvent(name: string, data?: Record<string, string>): void {
  if (typeof window === 'undefined') return;
  window.umami?.track(name, data);
}

/** 同一个 key 在同一浏览器里只上报一次，例如每个铸造订单只算一次。 */
export function trackOnce(name: string, key: string): void {
  if (typeof window === 'undefined') return;
  const storageKey = `umami-once:${name}:${key}`;
  try {
    if (localStorage.getItem(storageKey)) return;
    localStorage.setItem(storageKey, '1');
  } catch {
    // 隐私模式等情况读写 localStorage 失败时，宁可多报一次也不影响页面
  }
  window.umami?.track(name);
}
