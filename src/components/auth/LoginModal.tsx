'use client';

import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import { useLogin, usePrivy } from '@privy-io/react-auth';
import { useTranslations } from 'next-intl';
import SemiLogin from './SemiLogin';
import WalletLoginOptions from './WalletLoginOptions';
import { setLoginSession } from './login-session';
import { trackEvent } from '@/src/lib/analytics/umami';
import './auth-dialog.css';

/**
 * 全站登录弹层，默认使用 SEMI社区身份。
 * P12 C7 — Semi kill switch：NEXT_PUBLIC_SEMI_DISABLED=1 时隐藏 Semi、邮箱(Privy)转正，
 * 上线周 Semi API 波动可一键保住新用户登录（改 env + redeploy 即生效，零代码回滚）。
 */
const SEMI_DISABLED = process.env.NEXT_PUBLIC_SEMI_DISABLED === '1';

// 模块级 store + useSyncExternalStore：弹层是全站单例，非 React 代码也能调 openLoginModal。
let isOpen = false;
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

function getSnapshot(): boolean {
  return isOpen;
}

function getServerSnapshot(): boolean {
  return false;
}

export function openLoginModal(): void {
  if (isOpen) return;
  isOpen = true;
  notify();
}

export function closeLoginModal(): void {
  if (!isOpen) return;
  isOpen = false;
  notify();
}

// 用户主动关掉（×、点背景、Esc）与登录成功后的关闭要分开：前者会作废等登录后再做的动作。
const dismissListeners = new Set<() => void>();

export function subscribeLoginDismiss(cb: () => void): () => void {
  dismissListeners.add(cb);
  return () => { dismissListeners.delete(cb); };
}

function dismissLoginModal(): void {
  dismissListeners.forEach((listener) => listener());
  closeLoginModal();
}

export default function LoginModal({ externalWalletLoginEnabled }: {
  externalWalletLoginEnabled: boolean;
}) {
  const open = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const t = useTranslations('login');
  const [emailError, setEmailError] = useState(false);
  const { ready: privyReady } = usePrivy();
  const emailLoginRequested = useRef(false);
  const { login: privyLogin } = useLogin({
    onComplete: () => {
      if (!emailLoginRequested.current) return;
      emailLoginRequested.current = false;
      setLoginSession('email');
      trackEvent('login', { method: 'email' });
      closeLoginModal();
    },
    onError: () => {
      if (!emailLoginRequested.current) return;
      emailLoginRequested.current = false;
      setEmailError(true);
      openLoginModal();
    },
  });
  const dialogRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement;
    const restoreKeyboardFocus = previous instanceof HTMLElement && previous.matches(':focus-visible');
    const dialog = dialogRef.current;
    const priorOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const frame = requestAnimationFrame(() => {
      const preferred = dialog?.querySelector<HTMLElement>('[data-login-autofocus]:not(:disabled)');
      const fallback = dialog?.querySelector<HTMLElement>('button:not(:disabled), input:not(:disabled)');
      (preferred ?? fallback)?.focus();
    });
    return () => {
      cancelAnimationFrame(frame);
      document.body.style.overflow = priorOverflow;
      if (previous instanceof HTMLElement
        && (document.activeElement === document.body || dialog?.contains(document.activeElement))) {
        if (restoreKeyboardFocus) previous.focus({ preventScroll: true });
        else previous.blur();
      }
    };
  }, [open]);

  const keepFocusInside = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      dismissLoginModal();
      return;
    }
    if (event.key !== 'Tab') return;
    const items = [...(dialogRef.current?.querySelectorAll<HTMLElement>(
      'a[href], button:not(:disabled), input:not(:disabled), [tabindex]:not([tabindex="-1"])',
    ) ?? [])];
    if (items.length === 0) return;
    const first = items[0];
    const last = items.at(-1)!;
    if (event.shiftKey && (document.activeElement === first
      || !dialogRef.current?.contains(document.activeElement))) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  if (!open) return null;

  return (
    <div
      className="auth-dialog-backdrop"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) dismissLoginModal();
      }}
    >
      <div
        ref={dialogRef}
        className="auth-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        onKeyDown={keepFocusInside}
      >
        <header className="auth-dialog__header">
          <div>
            <p className="auth-dialog__eyebrow">{t('eyebrow')}</p>
            <h2 id={titleId}>{t('title')}</h2>
            <p id={descriptionId}>{t('description')}</p>
          </div>
          <button
            type="button"
            onClick={dismissLoginModal}
            aria-label={t('close')}
            className="auth-dialog__close"
          >
            <span aria-hidden="true">×</span>
          </button>
        </header>

        {SEMI_DISABLED ? (
          <button
            type="button"
            onClick={() => {
              setEmailError(false);
              emailLoginRequested.current = true;
              privyLogin({ loginMethods: ['email'] });
            }}
            disabled={!privyReady}
            className="auth-dialog__email auth-dialog__email--primary"
            data-login-autofocus
          >
            {t('email')}
          </button>
        ) : (
          <>
            <SemiLogin onSuccess={() => {
              setLoginSession('semi');
              trackEvent('login', { method: 'semi' });
              closeLoginModal();
            }} />
            <div className="auth-dialog__divider"><span>{t('or')}</span></div>
            <button
              type="button"
              onClick={() => {
                setEmailError(false);
                emailLoginRequested.current = true;
                privyLogin({ loginMethods: ['email'] });
              }}
              disabled={!privyReady}
              className="auth-dialog__email"
            >
              {t('email')}
            </button>
          </>
        )}
        {emailError && <p className="semi-login__error" role="alert">{t('emailError')}</p>}
        <WalletLoginOptions enabled={externalWalletLoginEnabled} onSuccess={closeLoginModal} />
      </div>
    </div>
  );
}
