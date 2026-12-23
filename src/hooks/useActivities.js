import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { fetchActivitiesByDeal, fetchActivities, addActivity, deleteActivity, updateActivity } from '../services/apiActivities';
import { useToast } from '../components/ui/Toast';
import { useAuth } from './useAuth';
import { useSubscription } from './useSubscription';
import { getLocalActivities, addLocalActivity, updateLocalActivity, deleteLocalActivity } from '../lib/localDb';

export function useActivities() {
  const { user } = useAuth();
  const { isGuestAccount } = useSubscription();

  return useQuery({
    queryKey: ['activities', user?.id, isGuestAccount],
    queryFn: async () => {
      if (isGuestAccount) {
        await new Promise(resolve => setTimeout(resolve, 200));
        return getLocalActivities();
      }
      return fetchActivities();
    },
    enabled: !!user?.id || isGuestAccount,
    retry: 2,
    staleTime: 5 * 60 * 1000,
  });
}

export function useDealActivities(dealId) {
  const { user } = useAuth();
  const { isGuestAccount } = useSubscription();

  return useQuery({
    queryKey: ['activities', user?.id, 'deal', dealId, isGuestAccount],
    queryFn: async () => {
      if (isGuestAccount) {
        return getLocalActivities().filter(a => a.deal_id === dealId);
      }
      return fetchActivitiesByDeal(dealId);
    },
    enabled: (!!user?.id || isGuestAccount) && !!dealId,
    retry: 2,
    staleTime: 2 * 60 * 1000,
  });
}

export function useAddActivity() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const { isGuestAccount } = useSubscription();

  return useMutation({
    // `silent` skips the toast when the caller reports the result itself
    mutationFn: async ({ silent, ...newActivity }) => { // eslint-disable-line no-unused-vars
      if (isGuestAccount) {
        await new Promise(resolve => setTimeout(resolve, 300));
        return addLocalActivity(newActivity);
      }
      return addActivity(newActivity);
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['activities'] });
      if (variables.deal_id) {
        queryClient.invalidateQueries({ queryKey: ['activities', 'deal', variables.deal_id] });
        // Instead of invalidating deals and triggering refetch, update the last_activity of the specific deal in the cache directly
        queryClient.setQueriesData({ queryKey: ['deals'] }, (old) => {
          if (!old) return old;
          return old.map(deal =>
            deal.id === variables.deal_id
              ? { ...deal, last_activity: new Date().toISOString() }
              : deal
          );
        });
      }
      if (!variables.silent) toast.success('บันทึกกิจกรรมแล้ว');
    },
    onError: (error) => {
      toast.error(error.message || 'บันทึกกิจกรรมไม่สำเร็จ');
    },
  });
}

export function useDeleteActivity() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const { isGuestAccount } = useSubscription();

  return useMutation({
    mutationFn: async (id) => {
      if (isGuestAccount) {
        await new Promise(resolve => setTimeout(resolve, 300));
        deleteLocalActivity(id);
        return { success: true };
      }
      return deleteActivity(id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['activities'] });
      toast.success('ลบกิจกรรมแล้ว');
    },
    onError: (error) => {
      toast.error(error.message || 'ลบกิจกรรมไม่ได้');
    },
  });
}

export function useUpdateActivity() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const { isGuestAccount } = useSubscription();

  return useMutation({
    mutationFn: async ({ id, updates }) => {
      if (isGuestAccount) {
        await new Promise(resolve => setTimeout(resolve, 300));
        return updateLocalActivity(id, updates);
      }
      return updateActivity(id, updates);
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['activities'] });
      if (variables.updates.deal_id || variables.deal_id) {
        queryClient.invalidateQueries({ queryKey: ['activities', 'deal', variables.updates.deal_id || variables.deal_id] });
      }
      if (!variables.silent) toast.success('อัปเดตกิจกรรมแล้ว');
    },
    onError: (error) => {
      toast.error(error.message || 'อัปเดตกิจกรรมไม่สำเร็จ');
    },
  });
}
