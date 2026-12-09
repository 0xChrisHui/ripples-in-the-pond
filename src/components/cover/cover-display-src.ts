import { arweaveTxIdOf } from '@/src/lib/arweave/shared';

/** 站内封面可优先读取镜像，原始永久地址仍由调用方持有。 */
export function coverDisplaySrc(originalUrl: string): string {
  try {
    const url = new URL(originalUrl);
    if (url.protocol !== 'https:' || url.username || url.password) return originalUrl;

    const txId = arweaveTxIdOf(url.href);
    return txId && url.pathname === `/${txId}` ? `/media/${txId}` : originalUrl;
  } catch {
    return originalUrl;
  }
}
