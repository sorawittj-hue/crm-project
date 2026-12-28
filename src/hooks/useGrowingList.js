import { useCallback, useRef, useState } from 'react';

const STEP = 60;

/**
 * Shows the first rows of a long list and adds more as its end comes near, so hundreds of rows do not
 * slow the page down. Put `end` as the ref of an element right after the rows; it is null when all are shown.
 */
export function useGrowingList(items) {
  const [limit, setLimit] = useState(STEP);
  const observer = useRef(null);
  const more = items.length > limit;

  const end = useCallback((element) => {
    observer.current?.disconnect();
    if (!element) return;
    observer.current = new IntersectionObserver(
      ([entry]) => entry.isIntersecting && setLimit((n) => n + STEP),
      { rootMargin: '800px' },
    );
    observer.current.observe(element);
    // A new observer per step also reports an end that is still in view after the rows were added
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [limit]);

  return { shown: more ? items.slice(0, limit) : items, end: more ? end : null };
}
