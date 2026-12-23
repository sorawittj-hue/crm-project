import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useToast } from '../components/ui/Toast';
import { addLocalCustomer } from '../lib/localDb';
import { createCustomer } from '../services/apiCustomers';
import { runInBatches } from '../utils/runInBatches';
import { useSubscription } from './useSubscription';

/** Saves many customers at once. Resolves with the ones that could not be saved. */
export function useImportCustomers() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const { isGuestAccount } = useSubscription();

  return useMutation({
    mutationFn: ({ customers, onProgress }) => runInBatches(
      customers,
      async (customer) => (isGuestAccount ? addLocalCustomer(customer) : createCustomer(customer)),
      { onProgress },
    ),
    onSuccess: ({ succeeded, failed }) => {
      queryClient.invalidateQueries({ queryKey: ['customers'] });
      if (succeeded.length) toast.success(`นำเข้าลูกค้าแล้ว ${succeeded.length} ราย`);
      if (failed.length) toast.error(`นำเข้าไม่สำเร็จ ${failed.length} ราย`);
    },
  });
}
