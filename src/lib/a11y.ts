import { useEffect, type RefObject } from 'react';

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const trapStack: Array<RefObject<HTMLElement>> = [];
let isRefocusing = false;

export function focusables(root: HTMLElement) {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (el) => !el.hasAttribute('hidden') && el.getClientRects().length > 0,
  );
}

/**
 * Keeps keyboard focus inside the top-most active `ref` (WCAG 2.1.2 / modal dialog pattern):
 * uses a stack + re-entrancy guard so nested dialogs never cause recursive focusin loops.
 */
export function useFocusTrap(ref: RefObject<HTMLElement>, active: boolean) {
  useEffect(() => {
    if (!active) return;
    trapStack.push(ref);

    const isTopMost = () => trapStack[trapStack.length - 1] === ref;

    const onKey = (e: KeyboardEvent) => {
      if (!isTopMost()) return;
      const root = ref.current;
      if (e.key !== 'Tab' || !root) return;
      const items = focusables(root);
      if (!items.length) {
        e.preventDefault();
        root.focus();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const current = document.activeElement as HTMLElement | null;
      if (!root.contains(current)) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
        return;
      }
      if (e.shiftKey && current === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && current === last) {
        e.preventDefault();
        first.focus();
      }
    };

    const onFocusIn = (e: FocusEvent) => {
      if (isRefocusing || !isTopMost()) return;
      const root = ref.current;
      if (root && e.target instanceof Node && !root.contains(e.target)) {
        isRefocusing = true;
        try {
          (focusables(root)[0] ?? root).focus();
        } finally {
          isRefocusing = false;
        }
      }
    };

    document.addEventListener('keydown', onKey);
    document.addEventListener('focusin', onFocusIn);
    return () => {
      const idx = trapStack.lastIndexOf(ref);
      if (idx !== -1) trapStack.splice(idx, 1);
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('focusin', onFocusIn);
    };
  }, [ref, active]);
}
