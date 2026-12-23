import { getMusicCatalog } from '@/src/lib/music-catalog/asset-registry';

/** 根目录已满 8 个文件，不用 app/sitemap.ts，改用同名路由；内容只来自随代码发布的曲目表，构建时生成即可。 */
export const dynamic = 'force-static';

const ORIGIN = 'https://pond-ripple.xyz';
const PAGES = ['/', '/lens', '/tracks', '/artist'];

function trackPages(): string[] {
  return getMusicCatalog().tracks.flatMap((track) => {
    const url = track.deployments.find((item) => item.chainId === 10 && item.status === 'ready')?.publicPlaybackUrl;
    return url ? [url] : [];
  });
}

export function GET() {
  const entries = [...PAGES, ...trackPages()].map((path) => `  <url><loc>${new URL(path, ORIGIN).href}</loc></url>`);
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join('\n')}\n</urlset>\n`;
  return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
}
