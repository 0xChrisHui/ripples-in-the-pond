'use client';

import { useTranslations } from 'next-intl';
import ProvenanceLedger, { type ProvenanceEntry } from '@/src/components/p11/ProvenanceLedger';
import type { EchoViewData } from '@/src/data/echo/types';

export default function EchoProvenance({ echo }: { echo: EchoViewData }) {
  const t = useTranslations('echo');
  const properties = echo.metadata.properties;
  const entries: ProvenanceEntry[] = [
    { id: 'origin', label: t('proof.origin'), value: echo.originWallet,
      source: t('proof.onchain'), href: `${echo.explorerUrl}#readContract` },
    { id: 'owner', label: t('owner'), value: echo.owner,
      source: t('proof.onchain'), href: `${echo.explorerUrl}#readContract` },
    { id: 'contract', label: t('proof.contract'), value: echo.contractAddress,
      source: echo.network, href: echo.explorerUrl },
    { id: 'token', label: t('proof.number'), value: echo.tokenId, displayValue: `#${echo.tokenId}`,
      source: t('proof.onchain'), copyable: false },
    { id: 'uri', label: t('proof.recordAddress'), value: echo.tokenUri,
      source: t('proof.onchain'), href: `${echo.verifiedGateways[0]}/${echo.metadataTxId}` },
    { id: 'metadata', label: t('proof.record'), value: echo.metadataTxId,
      source: t('gatewaysMatch', { count: echo.verifiedGateways.length }), href: `${echo.verifiedGateways[0]}/${echo.metadataTxId}` },
    { id: 'manifest', label: t('proof.clips'), value: properties.clipManifest,
      source: t('permanentMetadata'), href: `${echo.verifiedGateways[0]}/${properties.clipManifest.slice(5)}` },
    { id: 'decoder', label: t('proof.player'), value: echo.metadata.animation_url,
      source: t('permanentMetadata'), href: echo.metadata.animation_url.replace('ar://', `${echo.verifiedGateways[0]}/`) },
  ];
  return <ProvenanceLedger entries={entries} />;
}
