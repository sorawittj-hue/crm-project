import { useEffect, useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

const APP_NAME = 'Nova CRM';
const RETRY_MS = 50;
const GIVE_UP_AFTER = 30; // A list that has not loaded in 1.5 seconds keeps its top

/**
 * What a browser does on its own between real pages: a new page starts at its top, going back returns
 * to where you were, the tab carries the page's name, and the keyboard continues from the new content.
 * Returns the ref for the element that scrolls.
 */
export function usePageChange(title) {
  const { pathname, key } = useLocation();
  const type = useNavigationType();
  const scroller = useRef(null);
  const places = useRef(new Map());
  const current = useRef({ key, pathname });

  useEffect(() => {
    document.title = title ? `${title} · ${APP_NAME}` : APP_NAME;
  }, [title]);

  useEffect(() => {
    const element = scroller.current;
    if (!element) return undefined;
    const remember = () => places.current.set(current.current.key, element.scrollTop);
    element.addEventListener('scroll', remember, { passive: true });
    return () => element.removeEventListener('scroll', remember);
  }, []);

  useLayoutEffect(() => {
    const element = scroller.current;
    const from = current.current;
    current.current = { key, pathname };
    if (!element || from.key === key) return undefined;
    if (from.pathname === pathname) {
      // Same page with another filter: stay, and remember the place under the new entry
      places.current.set(key, element.scrollTop);
      return undefined;
    }

    if (!element.contains(document.activeElement)) element.focus({ preventScroll: true });
    const place = type === 'POP' ? places.current.get(key) || 0 : 0;
    element.scrollTop = place;
    if (!place) return undefined;

    // The page may still be loading and too short, so try again until it fits or the person scrolls
    let tries = 0;
    const timer = window.setInterval(() => {
      element.scrollTop = place;
      tries += 1;
      if (Math.abs(element.scrollTop - place) < 2 || tries >= GIVE_UP_AFTER) stop();
    }, RETRY_MS);
    const stop = () => {
      window.clearInterval(timer);
      element.removeEventListener('wheel', stop);
      element.removeEventListener('touchstart', stop);
    };
    element.addEventListener('wheel', stop, { passive: true });
    element.addEventListener('touchstart', stop, { passive: true });
    return stop;
  }, [key, pathname, type]);

  return scroller;
}
