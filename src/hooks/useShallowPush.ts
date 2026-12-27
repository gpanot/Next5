'use client';

import { usePathname } from 'next/navigation';
import { useCallback } from 'react';

/**
 * Adds a query-string change to the browser history without asking the server for the page again.
 * useSearchParams still updates and Back still works, so what the query picks shows at once.
 * Reads the address bar, not a render's params, so two quick changes never undo each other.
 */
export const useShallowPush = () => {
  const pathname = usePathname();
  return useCallback(
    (change: (params: URLSearchParams) => void) => {
      const params = new URLSearchParams(window.location.search);
      const before = params.toString();
      change(params);
      const after = params.toString();
      if (after !== before) window.history.pushState(null, '', after ? `${pathname}?${after}` : pathname);
    },
    [pathname],
  );
};
