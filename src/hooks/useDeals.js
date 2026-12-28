import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { addDeal, addMultipleDeals, deleteDeals, fetchDeals, restoreDeals, updateDeal } from '../services/apiDeals';
import { useToast } from '../components/ui/Toast';
import { useAuth } from './useAuth';
import { dispatchNotification } from '../services/integrationService';
import { useFollowsSheet } from './useSalesSheet';
import { useSubscription } from './useSubscription';
import { localDeals } from '../lib/localDb';
import { isPastMonth, toISODate } from '../utils/workQueue';
import { useAppStore } from '../store/useAppStore';

const DEALS = { queryKey: ['deals'] };

const selectDealRecords = (records) => records.map((deal) => ({
  ...deal,
  company: deal.company || deal.company_name || '',
  contact: deal.contact || deal.contact_name || '',
}));

export function useDeals() {
  const { user } = useAuth();
  const { isGuestAccount } = useSubscription();

  return useQuery({
    select: selectDealRecords,
    queryKey: ['deals', user?.id, isGuestAccount],
    queryFn: async () => (isGuestAccount ? localDeals.list() : fetchDeals()),
    enabled: !!user?.id || isGuestAccount,
    // Live sync keeps this fresh; coming back to the tab checks again in case it was asleep
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: true,
    gcTime: 60 * 60 * 1000,
  });
}

const customerOf = (deal) => deal.company || deal.title || 'ไม่ระบุชื่อบริษัท';
const sellerOf = (user) => user?.user_metadata?.full_name || user?.email?.split('@')[0] || '';

export function useUpdateDeal() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const { user } = useAuth();
  const { isGuestAccount } = useSubscription();

  return useMutation({
    mutationFn: async (changes) => (isGuestAccount ? localDeals.update(changes.id, changes) : updateDeal(changes)),
    // Show the change right away, and put the old list back if saving fails
    onMutate: async (changes) => {
      await queryClient.cancelQueries(DEALS);
      const before = queryClient.getQueriesData(DEALS);
      queryClient.setQueriesData(DEALS, (old) => old?.map((deal) => (deal.id === changes.id ? { ...deal, ...changes } : deal)));
      return { before };
    },
    onSuccess: (saved, changes, { before }) => {
      const row = saved || changes;
      queryClient.setQueriesData(DEALS, (old) => old?.map((deal) => (deal.id === row.id ? { ...deal, ...row } : deal)));
      const previous = before.flatMap(([, rows]) => rows || []).find((deal) => deal.id === changes.id);
      if (changes.stage === 'won' && previous?.stage !== 'won') {
        const deal = { ...previous, ...row };
        dispatchNotification('DEAL_WON', { customerName: customerOf(deal), title: deal.title, value: deal.value || 0, seller: sellerOf(user) });
      }
    },
    onError: (error, _, context) => {
      context?.before.forEach(([key, rows]) => queryClient.setQueryData(key, rows));
      toast.error(error.message || 'บันทึกดีลไม่ได้');
    },
  });
}

/** Newly created deals go to the top of every loaded list. */
const prepend = (queryClient, added) => queryClient.setQueriesData(DEALS, (old) => {
  if (!old) return old;
  const known = new Set(old.map((deal) => deal.id));
  return [...added.filter((deal) => !known.has(deal.id)), ...old];
});

export function useAddDeal() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const { user } = useAuth();
  const { isGuestAccount } = useSubscription();
  const followsSheet = useFollowsSheet();

  return useMutation({
    mutationFn: async (deal) => (isGuestAccount ? localDeals.add(deal) : addDeal({ sheet_pending: followsSheet && !isPastMonth(deal.actual_close_date), ...deal })),
    onSuccess: (deal) => {
      prepend(queryClient, [deal]);
      const boardDay = deal.actual_close_date || deal.expected_close_date;
      const elsewhere = boardDay && boardDay.slice(0, 7) !== toISODate(new Date()).slice(0, 7);
      toast.success(elsewhere ? `สร้างดีลแล้ว อยู่ในเดือน${new Date(boardDay).toLocaleDateString('th-TH', { month: 'long', year: 'numeric' })}` : 'สร้างดีลแล้ว');
      useAppStore.getState().setCreatedDeal(deal);
      dispatchNotification('DEAL_CREATED', { customerName: customerOf(deal), title: deal.title, value: deal.value || 0, seller: sellerOf(user) });
    },
    onError: (error) => toast.error(error.message || 'เพิ่มดีลไม่ได้'),
  });
}

export function useAddMultipleDeals() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const { isGuestAccount } = useSubscription();

  return useMutation({
    mutationFn: async (deals) => (isGuestAccount ? deals.map((deal) => localDeals.add(deal)) : addMultipleDeals(deals)),
    onSuccess: (added) => {
      prepend(queryClient, added);
      toast.success(`เพิ่ม ${added.length} ดีลแล้ว`);
    },
    onError: (error) => toast.error(error.message || 'เพิ่มดีลไม่ได้'),
  });
}

export function useDeleteDeals() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const { isGuestAccount } = useSubscription();

  const undo = async (ids) => {
    try {
      if (isGuestAccount) localDeals.restore(ids);
      else await restoreDeals(ids);
      await queryClient.invalidateQueries(DEALS);
      queryClient.invalidateQueries({ queryKey: ['trash'] });
      toast.success(ids.length > 1 ? `กู้คืน ${ids.length} ดีลแล้ว` : 'กู้คืนดีลแล้ว');
    } catch (error) {
      toast.error(error.message);
    }
  };

  return useMutation({
    mutationFn: async (ids) => (isGuestAccount ? localDeals.trashRows(ids) : deleteDeals(ids)),
    onSuccess: (_, ids) => {
      queryClient.setQueriesData(DEALS, (old) => old?.filter((deal) => !ids.includes(deal.id)));
      queryClient.invalidateQueries({ queryKey: ['trash'] });
      toast.success(ids.length > 1 ? `ลบ ${ids.length} ดีลแล้ว` : 'ลบดีลแล้ว', { duration: 8000, action: { label: 'เลิกทำ', onClick: () => undo(ids) } });
    },
    onError: (error) => toast.error(error.message || 'ลบดีลไม่ได้'),
  });
}
