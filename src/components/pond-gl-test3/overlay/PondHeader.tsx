'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import LoginButton from '@/src/components/auth/LoginButton';
import PondRouteLink from '@/src/components/pond-shell/PondRouteLink';
import { usePondNavigationWarmup } from '@/src/components/pond-shell/navigation/PondNavigation';
import LocaleSwitch from '@/src/components/pond-shell/navigation/LocaleSwitch';
import { usePondTransition } from '@/src/components/pond-shell/pond-transition';
import { isHomePath, LENS_PATH } from '@/src/components/pond-shell/transition/types';
import { requestLensExit } from '@/src/features/lens/lens-events';
import '@/src/components/pond-shell/navigation/header.css';

const MENU_ID = 'pond-public-navigation';

function PublicLinks({ onNavigate }: { onNavigate?: () => void }) {
  const t = useTranslations('nav');
  const onLens = usePathname() === LENS_PATH;
  const linkClass = [
    'flex min-h-11 items-center border-b border-[var(--p11-line)]',
    'text-sm text-[var(--p11-muted)] transition-colors duration-150',
    'hover:text-[var(--p11-brass-strong)] focus-visible:outline-2',
    'focus-visible:outline-offset-4 focus-visible:outline-[var(--p11-focus-color)]',
    'md:min-h-0 md:border-0 md:text-xs md:tracking-[var(--p11-tracking-label)]',
  ].join(' ');

  return (
    <>
      <PondRouteLink href="/artist" onClick={onNavigate} className={linkClass}>
        {t('artist')}
      </PondRouteLink>
      {/* 已在 /lens 时再点一次 = 退出（播放中先停止），不重复导航 */}
      <PondRouteLink href={LENS_PATH} className={linkClass} aria-current={onLens ? 'page' : undefined}
        onClick={(event) => { onNavigate?.(); if (onLens) { event.preventDefault(); requestLensExit(); } }}>
        {t('tracks')}
      </PondRouteLink>
    </>
  );
}

/** 首页与 GL 沙盒共用的公开导航；只有交互岛接管指针，空白区域继续交给水塘。 */
export default function PondHeader() {
  const pathname = usePathname();
  const transition = usePondTransition();
  const home = transition ? transition.transaction.interactiveOwner === 'home' : isHomePath(pathname);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const t = useTranslations('nav');
  const tc = useTranslations('common');
  usePondNavigationWarmup();
  const isSandbox = pathname === '/test3' || pathname === '/test4';

  useEffect(() => { queueMicrotask(() => setMenuOpen(false)); }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    const closeOnOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !menuRef.current?.contains(event.target)) setMenuOpen(false);
    };
    window.addEventListener('keydown', closeOnEscape);
    window.addEventListener('pointerdown', closeOnOutside, true);
    return () => {
      window.removeEventListener('keydown', closeOnEscape);
      window.removeEventListener('pointerdown', closeOnOutside, true);
    };
  }, [menuOpen]);

  return (
    <header
      data-pond-ui="true"
      data-p11-theme="pond"
      className="pond-global-header pointer-events-none fixed inset-x-0 top-0 z-[60] flex items-start justify-between gap-4 px-5 pt-[max(12px,env(safe-area-inset-top))] md:px-8 md:pt-5"
    >
      <PondRouteLink
        href="/"
        className="pond-global-header__home pointer-events-auto min-w-0 py-2 text-[var(--p11-bone)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--p11-focus-color)]"
      >
        {home || isSandbox ? <span className="block truncate font-[family-name:var(--p11-font-display)] text-xl font-light leading-none tracking-[0.04em] md:text-2xl">
          Ripples in the Pond
        </span> : <span className="pond-global-header__back">{tc('backToPond')}</span>}
        {isSandbox && (
          <span className="mt-1.5 block font-mono text-[9px] uppercase tracking-[0.18em] text-[var(--p11-faint)]">
            {pathname} · GL sandbox
          </span>
        )}
      </PondRouteLink>

      <nav aria-label={t('main')} className="pointer-events-auto hidden min-h-11 items-center gap-7 md:flex">
        <PublicLinks />
        <LocaleSwitch />
        <span className="h-4 w-px bg-[var(--p11-line)]" aria-hidden="true" />
        <LoginButton />
      </nav>

      <div ref={menuRef} className="pointer-events-auto relative md:hidden">
        <button
          type="button"
          aria-expanded={menuOpen}
          aria-controls={MENU_ID}
          aria-label={menuOpen ? t('closeMenu') : t('openMenu')}
          data-pond-focus-entry="home"
          onClick={() => setMenuOpen((open) => !open)}
          className="pond-global-header__menu-button flex h-11 w-11 items-center justify-center border border-[var(--p11-line)] bg-[var(--p11-overlay)] text-[var(--p11-bone)] backdrop-blur-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--p11-focus-color)]"
        >
          <span className="relative block h-3.5 w-4" aria-hidden="true">
            <span className={`absolute left-0 top-0 h-px w-4 bg-current transition-transform ${menuOpen ? 'translate-y-[6px] rotate-45' : ''}`} />
            <span className={`absolute left-0 top-[6px] h-px w-4 bg-current transition-opacity ${menuOpen ? 'opacity-0' : ''}`} />
            <span className={`absolute left-0 top-3 h-px w-4 bg-current transition-transform ${menuOpen ? '-translate-y-[6px] -rotate-45' : ''}`} />
          </span>
        </button>

        {menuOpen && (
          <div
            id={MENU_ID}
            className="absolute right-0 top-[52px] w-[min(280px,calc(100vw-40px))] border border-[var(--p11-line)] bg-[var(--p11-overlay)] px-5 py-3 shadow-[var(--p11-shadow-raised)] backdrop-blur-xl"
          >
            <div className="flex flex-col">
              <PublicLinks onNavigate={() => setMenuOpen(false)} />
              <div className="flex min-h-14 items-center justify-between gap-3 pt-2">
                {/* P19：手机顶栏放不下 CN/EN（会截断品牌名），放进菜单与登录同行；桌面在顶栏 */}
                <LocaleSwitch />
                <LoginButton />
              </div>
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
