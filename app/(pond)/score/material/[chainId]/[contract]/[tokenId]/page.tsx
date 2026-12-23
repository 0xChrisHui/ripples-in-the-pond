import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { findOriginalTrackByAsset } from '@/src/lib/music-catalog/asset-registry';
import { normalizeContract, normalizeTokenId } from '@/src/lib/music-catalog/identity';
import '@/app/tracks/tracks.css';

type Props = { params: Promise<{ chainId: string; contract: string; tokenId: string }> };

function findTrack(values: Awaited<Props['params']>) {
  if (!/^(1|10)$/.test(values.chainId)) return null;
  try {
    return findOriginalTrackByAsset(Number(values.chainId), normalizeContract(values.contract), normalizeTokenId(values.tokenId));
  } catch { return null; } // 地址或编号写错，按不存在处理
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const track = findTrack(await params);
  if (!track) return { title: '作品不存在 · Ripples in the Pond', robots: { index: false } };
  return { title: `原曲 ${String(track.displayNumber).padStart(2, '0')} — Ripples in the Pond` };
}

export default async function MaterialPage({ params }: Props) {
  const track = findTrack(await params);
  if (!track) notFound();
  return <div data-pond-tracks-route="true" data-original-track={track.trackId} />;
}
