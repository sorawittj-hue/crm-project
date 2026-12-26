import { useEffect, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchSalesSheet } from '../services/apiSalesSheet';
import { followSheetFile } from '../services/sheetFile';
import { sheetMonths } from '../utils/salesSheet';
import { useAuth } from './useAuth';
import { useSubscription } from './useSubscription';

const EMPTY = [];

/** Figures from the linked sales file for one year: `data` is the newest reading, `rows` one reading per day. */
export function useSalesSheet(year, { enabled = true } = {}) {
  const { user } = useAuth();
  const query = useQuery({
    queryKey: ['sales_sheet', user?.id, year],
    queryFn: () => fetchSalesSheet(year),
    enabled: Boolean(user?.id) && enabled,
    // The computer that has the file may save new figures at any time
    refetchInterval: 5 * 60_000,
  });
  const rows = query.data || EMPTY;
  return { rows, data: rows[0]?.data || null, fileName: rows[0]?.file_name, readAt: rows[0]?.read_at, settled: query.isFetched };
}

/** This month's real sales, `{ amount, target }` for me and for the team. Null when the file has none yet. */
export function useSheetMonth(now = new Date()) {
  const { data, settled } = useSalesSheet(now.getFullYear());
  const month = now.getMonth();
  return useMemo(() => {
    const pick = (who) => {
      const figures = sheetMonths(data, who)?.[month];
      return figures && figures.amount !== null ? figures : null;
    };
    return { mine: pick('mine'), team: pick('team'), settled };
  }, [data, month, settled]);
}

/** Reads the linked file while the app is open. Mounted once, in the app layout. */
export function useSalesSheetSync() {
  const { user } = useAuth();
  const { isGuestAccount, shouldBlockBasic, isLoading } = useSubscription();
  const userId = isGuestAccount || shouldBlockBasic || isLoading ? null : user?.id;
  useEffect(() => (userId ? followSheetFile(userId) : undefined), [userId]);
}
