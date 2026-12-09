'use client';

import { coverDisplaySrc } from './cover-display-src';

/** 在已有的封面容器内按中央裁切显示。 */
export default function CoverImage({ url }: { url: string }) {
  if (!url) return null;

  const src = coverDisplaySrc(url);
  const hasMirror = src !== url;

  function fallback(image: HTMLImageElement) {
    if (image.getAttribute('src') === src) image.src = url;
  }

  function checkForEarlyFailure(image: HTMLImageElement | null) {
    // 同源 404 可能在 React 接管服务端 HTML 之前就已返回。
    if (image?.complete && image.naturalWidth === 0) fallback(image);
  }

  return (
    // 直接读取镜像和网关，保留原图 MIME 并处理浏览器收到的加载错误。
    // eslint-disable-next-line @next/next/no-img-element
    <img
      key={url}
      src={src}
      alt=""
      className="pointer-events-none absolute inset-0 size-full object-cover"
      ref={hasMirror ? checkForEarlyFailure : undefined}
      onError={hasMirror ? (event) => fallback(event.currentTarget) : undefined}
    />
  );
}
