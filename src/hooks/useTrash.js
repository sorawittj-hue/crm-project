import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useToast } from '../components/ui/Toast';
import { localCustomers, localDeals } from '../lib/localDb';
import { restoreCustomers } from '../services/apiCustomers';
import { restoreDeals } from '../services/apiDeals';
import { fetchTrash, purge, toTrashItems } from '../services/apiTrash';
import { useAuth } from './useAuth';
import { useSubscription } from './useSubscription';

const LOCAL = { deal: localDeals, customer: localCustomers };

export function useTrash() {
  const { user } = useAuth();
  const { isGuestAccount } = useSubscription();
  return useQuery({
    queryKey: ['trash', user?.id, isGuestAccount],
    queryFn: async () => (isGuestAccount ? toTrashItems(localDeals.trash(), localCustomers.trash()) : fetchTrash()),
    enabled: Boolean(user?.id) || isGuestAccount,
    staleTime: 0,
  });
}

/** `action` is 'restore' or 'purge'; `items` come from useTrash. */
export function useTrashAction() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const { isGuestAccount } = useSubscription();

  return useMutation({
    mutationFn: async ({ action, items }) => {
      for (const kind of ['customer', 'deal']) {
        const ids = items.filter((item) => item.kind === kind).map((item) => item.id);
        if (!ids.length) continue;
        if (isGuestAccount) LOCAL[kind][action](ids);
        else if (action === 'purge') await purge(kind, ids);
        else await (kind === 'deal' ? restoreDeals : restoreCustomers)(ids);
      }
    },
    onSuccess: (_, { action, items }) => {
      toast.success(`${action === 'restore' ? 'กู้คืน' : 'ลบถาวร'}แล้ว ${items.length} รายการ`);
    },
    onError: (error) => toast.error(error.message),
    onSettled: () => ['trash', 'deals', 'customers', 'activities'].forEach((key) => queryClient.invalidateQueries({ queryKey: [key] })),
  });
}
