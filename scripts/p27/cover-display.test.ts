import assert from 'node:assert/strict';
import test from 'node:test';
import type { ImgHTMLAttributes, ReactElement, RefCallback, SyntheticEvent } from 'react';
import CoverImage from '../../src/components/cover/CoverImage';
import { coverDisplaySrc } from '../../src/components/cover/cover-display-src';

const txId = 'V1SPx8eZfj-qbl_D1S2xkBZWSQ-7aCCdLSzM9Lk4Z5Y';
const gatewayUrl = `https://arweave.net/${txId}`;
const mirrorSrc = `/media/${txId}`;

test('Score 和 Echo 的网关地址使用同一条 43 位同源路径', () => {
  for (const host of ['arweave.net', 'ardrive.net', 'arweave.tokyo']) {
    assert.equal(coverDisplaySrc(`https://${host}/${txId}`), mirrorSrc);
  }
});

test('错误长度、非法字符和非独立 txid 路径原样保留', () => {
  for (const url of [
    '', '不是 URL', `https://arweave.net/${txId.slice(1)}`,
    `${gatewayUrl}A`, `https://arweave.net/@${txId.slice(1)}`,
    `${gatewayUrl}/cover.png`, `${gatewayUrl}/`,
  ]) {
    assert.equal(coverDisplaySrc(url), url);
  }
});

test('非网关地址维持原样，即使路径恰好是合法 txid', () => {
  for (const url of [
    '/covers/record.png', mirrorSrc, `https://covers.example/${txId}`,
    `https://arweave.net.example/${txId}`, `ftp://arweave.net/${txId}`,
  ]) {
    assert.equal(coverDisplaySrc(url), url);
  }
});

type ImageElement = ReactElement<ImgHTMLAttributes<HTMLImageElement> & {
  ref?: RefCallback<HTMLImageElement>;
}>;

function imageAt(src: string, complete = false) {
  const image = {
    src, complete, naturalWidth: 0,
    getAttribute(name: string) { return name === 'src' ? this.src : null; },
  };
  return image as unknown as HTMLImageElement;
}

test('同源图片的 onError 切回原地址一次，保留原有查询参数', () => {
  const original = `${gatewayUrl}?download=1`;
  const cover: ImageElement | null = CoverImage({ url: original });
  assert.equal(cover?.props.src, mirrorSrc);

  const image = imageAt(mirrorSrc);
  const error = { currentTarget: image } as SyntheticEvent<HTMLImageElement>;
  cover.props.onError?.(error);
  assert.equal(image.src, original);

  // 用 setter 监测是否再次给网关地址赋值，避免原图报错时循环重试。
  Object.defineProperty(image, 'src', { get: () => original, set: assert.fail });
  cover.props.onError?.(error);
});

test('挂载时已加载失败的同源图片也会回退，仍在加载的图片继续等待', () => {
  const cover: ImageElement | null = CoverImage({ url: gatewayUrl });
  assert.ok(cover?.props.ref);
  const failed = imageAt(mirrorSrc, true);
  cover.props.ref(failed);
  assert.equal(failed.src, gatewayUrl);
  const pending = imageAt(mirrorSrc);
  cover.props.ref(pending);
  assert.equal(pending.src, mirrorSrc);
});

test('空封面不发起请求，普通图片没有网关重试', () => {
  assert.equal(CoverImage({ url: '' }), null);
  const cover: ImageElement | null = CoverImage({ url: '/covers/record.png' });
  assert.equal(cover?.props.src, '/covers/record.png');
  assert.equal(cover.props.onError, undefined);
});
