'use client';

import { useTranslations } from 'next-intl';
import { GROUPS } from '@/src/components/archipelago/sphere-config';
import { usePlayer } from '@/src/components/player/PlayerProvider';
import type { GlSim } from '../spheres/use-gl-sim';

/**
 * I1 — GL 切组 nav（左上 A/B/C）。取代被卸载的 Archipelago SVG nav。
 * 点击直接切 GL 组（glSim.setGroup → 重建 sim），修掉 G4「nav 点击 GL 不跟随」的历史限制；
 * 顺手发一道 bg-ripple:wave（复用涟漪桥 → 水面起波 + 推球），与键盘 ←→ 并行。
 */
export default function GlNav({ glSim, playbackActive = false }: {
  glSim: GlSim; playbackActive?: boolean;
}) {
  const t = useTranslations('home');
  const { playing } = usePlayer();
  const locked = playing || playbackActive;
  const pick = (id: (typeof GROUPS)[number]['id'], el: HTMLElement) => {
    if (id === glSim.groupId) return;
    const r = el.getBoundingClientRect();
    window.dispatchEvent(
      new CustomEvent('bg-ripple:wave', { detail: { x: r.left, y: r.top + r.height / 2, size: 520, duration: 18 } }),
    );
    glSim.setGroup(id);
  };

  return (
    <nav className="pointer-events-auto fixed left-6 top-24 z-30 flex flex-col items-start gap-1" aria-label={t('layouts')}>
      {GROUPS.map((g) => {
        const active = g.id === glSim.groupId;
        return (
          <button
            key={g.id}
            type="button"
            disabled={locked}
            aria-label={t('layoutOption', { name: g.label })}
            aria-pressed={active}
            onClick={(e) => pick(g.id, e.currentTarget)}
            className={[
              'flex min-h-10 min-w-14 items-center gap-2 rounded px-3 text-xs tracking-[0.14em] transition disabled:cursor-not-allowed disabled:opacity-30',
              active
                ? 'border border-white/10 bg-white/5 text-white/80'
                : 'border border-transparent text-white/45 hover:text-white/70',
            ].join(' ')}
          >
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: g.color }} />
            {g.label}
          </button>
        );
      })}
    </nav>
  );
}
