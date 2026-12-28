import { useSyncExternalStore } from 'react';

export function useMediaQuery(query) {
  return useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(query);
      list.addEventListener('change', onChange);
      return () => list.removeEventListener('change', onChange);
    },
    () => window.matchMedia(query).matches,
  );
}

/** Same width as Tailwind's `md`: below it, pages show their phone layout. */
export const useIsDesktop = () => useMediaQuery('(min-width: 768px)');
