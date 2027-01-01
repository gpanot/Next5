'use client';

import { useEffect, type RefObject } from 'react';

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';

export const useFocusTrap = (ref: RefObject<HTMLElement | null>, active: boolean): void => {
  useEffect(() => {
    if (!active) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Tab' || !ref.current) return;

      const items = Array.from(ref.current.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (items.length === 0) return;

      const first = items[0];
      const last = items[items.length - 1];
      const target = document.activeElement;

      // Nothing holds the focus (the button just tapped is gone): come back in instead of walking the page behind.
      if (target === document.body) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
        return;
      }
      // Also true on the title, which takes focus when the dialog opens and sits before the first control.
      const atStart = target === first || target === ref.current
        || (target !== null && ref.current.contains(target) && Boolean(first.compareDocumentPosition(target) & Node.DOCUMENT_POSITION_PRECEDING));

      if (!event.shiftKey && target === last) {
        event.preventDefault();
        first.focus();
      } else if (event.shiftKey && atStart) {
        event.preventDefault();
        last.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [ref, active]);
};
