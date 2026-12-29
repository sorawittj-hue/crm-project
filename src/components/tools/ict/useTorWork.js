import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../../hooks/useAuth';

const EMPTY = { text: '', tor: null };

/**
 * The TOR being worked on: { text, tor: { title, budget, conditions, items } }.
 * Kept for this browser tab, so looking something up on another page loses nothing.
 * An item: { id, name, kind, qty, unit, price, specs, std, pick }. `std` is the number of the item in the standard,
 * null for none, undefined to let the app choose. `pick`: { productId, price, edits }.
 */
export function useTorWork() {
  const { user } = useAuth();
  const key = `nova_tor_${user?.id || 'guest'}`;
  const [work, setWork] = useState(() => {
    try {
      return { ...EMPTY, ...JSON.parse(sessionStorage.getItem(key)) };
    } catch {
      return EMPTY;
    }
  });

  useEffect(() => {
    try {
      if (work.text || work.tor) sessionStorage.setItem(key, JSON.stringify(work));
      else sessionStorage.removeItem(key);
    } catch {
      // Storage is full or off: the work then lasts as long as the page is open
    }
  }, [key, work]);

  const setTor = useCallback((changes) => setWork((w) => ({ ...w, tor: { ...w.tor, ...changes } })), []);
  const setItem = useCallback((id, changes) => setWork((w) => ({ ...w, tor: { ...w.tor, items: w.tor.items.map((i) => (i.id === id ? { ...i, ...changes } : i)) } })), []);
  return { work, setWork, setTor, setItem, clear: useCallback(() => setWork(EMPTY), []) };
}

export const newItemId = () => crypto.randomUUID();
