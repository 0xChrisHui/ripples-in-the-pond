import { useLayoutEffect, type RefObject } from 'react';

export function useMintDialogFocus(
  dialogRef: RefObject<HTMLElement | null>,
  closeRef: RefObject<() => void>,
  busyRef: RefObject<boolean>,
  visible: boolean,
): void {
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!visible || !dialog) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialog.focus();
    const onFocus = (event: FocusEvent) => {
      if (event.target instanceof Node && !dialog.contains(event.target)) dialog.focus();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busyRef.current) closeRef.current();
      if (event.key !== 'Tab') return;
      const items = [...dialog.querySelectorAll<HTMLElement>(
        'a[href], button, input, select, textarea, [tabindex]',
      )].filter(item => item.tabIndex >= 0 && !item.matches(':disabled') && item.getClientRects().length > 0);
      const first = items[0];
      const last = items[items.length - 1];
      const index = items.indexOf(document.activeElement as HTMLElement);
      if (index < 0 || (event.shiftKey ? index === 0 : index === items.length - 1)) {
        event.preventDefault();
        ((event.shiftKey ? last : first) ?? dialog).focus();
      }
    };
    document.addEventListener('focusin', onFocus);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('focusin', onFocus);
      document.removeEventListener('keydown', onKeyDown);
      if (previous?.isConnected) previous.focus();
    };
  }, [busyRef, closeRef, dialogRef, visible]);
}
