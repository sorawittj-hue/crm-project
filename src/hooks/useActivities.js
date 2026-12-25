import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { addActivity, deleteActivity, fetchActivities, updateActivity } from '../services/apiActivities';
import { useToast } from '../components/ui/Toast';
import { useAuth } from './useAuth';
import { useSubscription } from './useSubscription';
import { localActivities } from '../lib/localDb';

const ACTIVITIES = { queryKey: ['activities'] };

export function useActivities() {
  const { user } = useAuth();
  const { isGuestAccount } = useSubscription();

  return useQuery({
    queryKey: ['activities', user?.id, isGuestAccount],
    queryFn: async () => (isGuestAccount ? localActivities.list() : fetchActivities()),
    enabled: !!user?.id || isGuestAccount,
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: true,
  });
}

export function useDealActivities(dealId) {
  const { user } = useAuth();
  const { isGuestAccount } = useSubscription();

  return useQuery({
    queryKey: ['activities', user?.id, 'deal', dealId, isGuestAccount],
    queryFn: async () => (isGuestAccount ? localActivities.list().filter((a) => a.deal_id === dealId) : fetchActivities(dealId)),
    enabled: (!!user?.id || isGuestAccount) && !!dealId,
    staleTime: 2 * 60 * 1000,
  });
}

export function useAddActivity() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const { isGuestAccount } = useSubscription();

  return useMutation({
    // `silent` skips the toast when the caller reports the result itself
    mutationFn: async ({ silent, ...activity }) => (isGuestAccount ? localActivities.add(activity) : addActivity(activity)), // eslint-disable-line no-unused-vars
    onSuccess: (_, { deal_id: dealId, silent }) => {
      queryClient.invalidateQueries(ACTIVITIES);
      // The database moves the deal's last activity too, so show that without loading the deals again
      if (dealId) queryClient.setQueriesData({ queryKey: ['deals'] }, (old) => old?.map((deal) => (deal.id === dealId ? { ...deal, last_activity: new Date().toISOString() } : deal)));
      if (!silent) toast.success('บันทึกกิจกรรมแล้ว');
    },
    onError: (error) => toast.error(error.message || 'บันทึกกิจกรรมไม่สำเร็จ'),
  });
}

export function useDeleteActivity() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const { isGuestAccount } = useSubscription();

  return useMutation({
    mutationFn: async (id) => (isGuestAccount ? localActivities.purge([id]) : deleteActivity(id)),
    onSuccess: () => {
      queryClient.invalidateQueries(ACTIVITIES);
      toast.success('ลบกิจกรรมแล้ว');
    },
    onError: (error) => toast.error(error.message || 'ลบกิจกรรมไม่ได้'),
  });
}

export function useUpdateActivity() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const { isGuestAccount } = useSubscription();

  return useMutation({
    mutationFn: async ({ id, updates }) => (isGuestAccount ? localActivities.update(id, updates) : updateActivity(id, updates)),
    onSuccess: (_, { silent }) => {
      queryClient.invalidateQueries(ACTIVITIES);
      if (!silent) toast.success('อัปเดตกิจกรรมแล้ว');
    },
    onError: (error) => toast.error(error.message || 'อัปเดตกิจกรรมไม่สำเร็จ'),
  });
}
