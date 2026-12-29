import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useToast } from '../components/ui/Toast';
import { localStandards } from '../lib/localDb';
import { deleteIctStandard, fetchIctStandards, saveIctStandard } from '../services/apiIctStandards';
import { useSubscription } from './useSubscription';

const KEY = ['ict_standards'];

/** Every edition the person can use, newest first. The one shipped with the app is always there, even offline. */
export function useIctStandards() {
  const { isGuestAccount } = useSubscription();
  return useQuery({
    queryKey: [...KEY, isGuestAccount],
    queryFn: async () => {
      const { default: shipped } = await import('../data/ictStandard-2569-10.json');
      let saved = [];
      let failed = false;
      try {
        saved = isGuestAccount ? localStandards.list() : await fetchIctStandards();
      } catch {
        failed = true;
      }
      const editions = [...saved, ...(saved.some((s) => s.key === shipped.key) ? [] : [shipped])];
      return { editions: editions.sort((a, b) => b.key.localeCompare(a.key)), failed };
    },
    staleTime: 30 * 60 * 1000,
  });
}

export function useSaveIctStandard() {
  const client = useQueryClient();
  const toast = useToast();
  const { isGuestAccount } = useSubscription();
  return useMutation({
    mutationFn: async (standard) => {
      if (!isGuestAccount) return saveIctStandard(standard);
      localStandards.purge(localStandards.list().filter((s) => s.key === standard.key).map((s) => s.id));
      return localStandards.add(standard);
    },
    onSuccess: async (_, { label }) => {
      await client.invalidateQueries({ queryKey: KEY });
      toast.success(`ใช้เกณฑ์ฉบับ${label} แล้ว`);
    },
    onError: (error) => toast.error(error.message),
  });
}

export function useDeleteIctStandard() {
  const client = useQueryClient();
  const toast = useToast();
  const { isGuestAccount } = useSubscription();
  return useMutation({
    mutationFn: async ({ id }) => (isGuestAccount ? localStandards.purge([id]) : deleteIctStandard(id)),
    onSuccess: async (_, { label }) => {
      await client.invalidateQueries({ queryKey: KEY });
      toast.success(`ลบเกณฑ์ฉบับ${label} แล้ว`);
    },
    onError: (error) => toast.error(error.message),
  });
}
