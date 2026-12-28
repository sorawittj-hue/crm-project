import { useEffect, useMemo, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useToast } from '../components/ui/Toast';
import { formatFullCurrency } from '../lib/formatters';
import { parseYearMonth } from '../lib/utils';
import { setSheetPending, updateDeal } from '../services/apiDeals';
import { fetchSheetCheck, saveSheetCheck } from '../services/apiSalesSheet';
import { buildCloseUpdates } from '../utils/closeDeal';
import { runInBatches } from '../utils/runInBatches';
import { sheetMonths } from '../utils/salesSheet';
import { matchWaiting, monthName, sheetCheck, startingAmounts } from '../utils/sheetCheck';
import { useAuth } from './useAuth';
import { useDeals } from './useDeals';
import { lastYearCounts, useSalesSheet } from './useSalesSheet';
import { useSubscription } from './useSubscription';

const EMPTY = [];

/** My own months of the linked file next to my won deals. Null until everything is loaded, or without a file. */
export function useSheetCheck(year, { enabled = true } = {}) {
  const { user } = useAuth();
  const { data: sheet } = useSalesSheet(year, { enabled });
  const { data: deals, isSuccess: dealsLoaded } = useDeals();
  const { data: saved, isSuccess: checkedLoaded } = useQuery({
    queryKey: ['sheet_checked', user?.id, year],
    queryFn: () => fetchSheetCheck(year),
    enabled: Boolean(user?.id && sheet) && enabled,
    refetchInterval: 5 * 60_000,
  });
  return useMemo(() => {
    const mine = sheetMonths(sheet, 'mine');
    if (!mine || !dealsLoaded || !checkedLoaded) return null;
    const person = sheet.people[sheet.me].name;
    const checked = saved?.person === person ? saved.amounts : null; // Another column means other amounts, so start over
    return { started: Boolean(checked), months: sheetCheck({ amounts: mine.map((m) => m.amount), checked, deals, year }).map((m) => ({ ...m, person })) };
  }, [sheet, deals, dealsLoaded, saved, checkedLoaded, year]);
}

/** Every month with something left to do, oldest first. */
export function useSheetWork() {
  const now = new Date();
  const before = useSheetCheck(now.getFullYear() - 1, { enabled: lastYearCounts(now) });
  const current = useSheetCheck(now.getFullYear());
  const { data: deals } = useDeals();
  const newYear = !current && before ? now.getFullYear() : null;
  return useMemo(() => {
    const months = [before, current].flatMap((check) => (check?.started ? check.months : []));
    return {
      linked: Boolean(before || current),
      months: months.filter((m) => m.waiting.length || m.unexplained),
      waitingCount: months.reduce((n, m) => n + m.waiting.length, 0),
      waitingTotal: months.reduce((n, m) => n + m.waitingTotal, 0),
      // Won in January, before the workbook of the new year has been read
      early: newYear ? (deals || EMPTY).filter((d) => d.stage === 'won' && d.sheet_pending && parseYearMonth(d.actual_close_date)?.year === newYear) : EMPTY,
    };
  }, [before, current, deals, newYear]);
}

/**
 * Accounts for the file's present total of one month. `waiting` deals become part of it,
 * `closing` deals are open ones that turn out to be sold, and the rest counts as other sales.
 */
export function useSettleSheet() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const toast = useToast();
  return useMutation({
    mutationFn: async ({ month, waiting = EMPTY, closing = EMPTY, closeDate }) => {
      if (waiting.length) await setSheetPending(waiting.map((d) => d.id), false);
      const { failed } = await runInBatches(closing, (deal) => updateDeal({ id: deal.id, probability: 100, ...buildCloseUpdates(deal, 'won', { closeDate }) }));
      if (failed.length) throw new Error(`ปิดดีลไม่สำเร็จ ${failed.length} ดีล ลองใหม่อีกครั้ง`);
      const { amounts } = await fetchSheetCheck(month.year);
      await saveSheetCheck(month.year, month.person, amounts.map((amount, i) => (i === month.month - 1 ? month.file : amount)));
    },
    onError: (error) => {
      console.error('Unable to settle the sales file:', error);
      toast.error(error.message?.includes('ดีล') ? error.message : 'บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง');
    },
    onSettled: () => Promise.all([
      queryClient.invalidateQueries({ queryKey: ['deals'] }),
      queryClient.invalidateQueries({ queryKey: ['sheet_checked', user?.id] }),
    ]),
  });
}

/** Starts new years and ticks off waiting deals once their amount shows up in the file. Mounted once, in the app layout. */
export function useSheetMatching() {
  const now = new Date();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { shouldBlockBasic } = useSubscription();
  const { success } = useToast();
  const { mutateAsync: settle } = useSettleSheet();
  const before = useSheetCheck(now.getFullYear() - 1, { enabled: lastYearCounts(now) });
  const current = useSheetCheck(now.getFullYear());
  const busy = useRef(false);

  useEffect(() => {
    if (busy.current || shouldBlockBasic) return;
    const run = async (work) => {
      busy.current = true;
      try {
        await work();
      } catch (error) {
        console.warn('Sales file not matched, trying again with the next change:', error);
      } finally {
        busy.current = false;
      }
    };
    const checks = [before, current].filter(Boolean);
    const fresh = checks.find((check) => !check.started);
    if (fresh) {
      run(async () => {
        await saveSheetCheck(fresh.months[0].year, fresh.months[0].person, startingAmounts(fresh.months));
        await queryClient.invalidateQueries({ queryKey: ['sheet_checked', user?.id] });
      });
      return;
    }
    const month = checks.flatMap((check) => check.months).find(matchWaiting);
    if (!month) return;
    const waiting = matchWaiting(month);
    run(async () => {
      await settle({ month, waiting });
      success(`ยอด${monthName(month.month)}ในไฟล์ตรงกับ ${waiting.length} ดีลที่รออยู่ ${formatFullCurrency(month.unexplained)} ลงไฟล์แล้ว`);
    });
  }, [before, current, shouldBlockBasic, queryClient, user?.id, settle, success]);
}
