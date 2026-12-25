import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { createCustomer, deleteCustomer, fetchCustomers, restoreCustomers, updateCustomer } from '../services/apiCustomers';
import { useToast } from '../components/ui/Toast';
import { useAuth } from './useAuth';
import { useSubscription } from './useSubscription';
import { localCustomers } from '../lib/localDb';

const CUSTOMERS = { queryKey: ['customers'] };

const selectCustomerRecords = (records) => records.map((customer) => ({
  ...customer,
  name: customer.name || customer.contact_name || customer.company || customer.company_name || '',
  company: customer.company || customer.company_name || '',
}));

export function useCustomers() {
  const { user } = useAuth();
  const { isGuestAccount } = useSubscription();

  return useQuery({
    select: selectCustomerRecords,
    queryKey: ['customers', user?.id, isGuestAccount],
    queryFn: async () => (isGuestAccount ? localCustomers.list() : fetchCustomers()),
    enabled: !!user?.id || isGuestAccount,
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: true,
    gcTime: 60 * 60 * 1000,
  });
}

export function useCreateCustomer() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const { isGuestAccount } = useSubscription();

  return useMutation({
    mutationFn: async (customer) => (isGuestAccount ? localCustomers.add(customer) : createCustomer(customer)),
    onSuccess: (customer) => {
      queryClient.setQueriesData(CUSTOMERS, (old) => (old && !old.some((c) => c.id === customer.id) ? [customer, ...old] : old));
      toast.success('เพิ่มลูกค้าแล้ว');
    },
    onError: (error) => toast.error(error.message || 'เพิ่มลูกค้าไม่ได้'),
  });
}

export function useUpdateCustomer() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const { isGuestAccount } = useSubscription();

  return useMutation({
    mutationFn: async (changes) => (isGuestAccount ? localCustomers.update(changes.id, changes) : updateCustomer(changes)),
    onMutate: async (changes) => {
      await queryClient.cancelQueries(CUSTOMERS);
      const before = queryClient.getQueriesData(CUSTOMERS);
      queryClient.setQueriesData(CUSTOMERS, (old) => old?.map((c) => (c.id === changes.id ? { ...c, ...changes } : c)));
      return { before };
    },
    onSuccess: (saved, changes) => {
      const row = saved || changes;
      queryClient.setQueriesData(CUSTOMERS, (old) => old?.map((c) => (c.id === row.id ? { ...c, ...row } : c)));
      toast.success('บันทึกแล้ว');
    },
    onError: (error, _, context) => {
      context?.before.forEach(([key, rows]) => queryClient.setQueryData(key, rows));
      toast.error(error.message || 'บันทึกลูกค้าไม่ได้');
    },
  });
}

export function useDeleteCustomer({ quiet = false } = {}) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const { isGuestAccount } = useSubscription();

  const undo = async (id) => {
    try {
      if (isGuestAccount) localCustomers.restore([id]);
      else await restoreCustomers([id]);
      await queryClient.invalidateQueries(CUSTOMERS);
      queryClient.invalidateQueries({ queryKey: ['trash'] });
      toast.success('กู้คืนลูกค้าแล้ว');
    } catch (error) {
      toast.error(error.message);
    }
  };

  return useMutation({
    mutationFn: async (id) => (isGuestAccount ? localCustomers.trashRows([id]) : deleteCustomer(id)),
    onSuccess: (_, id) => {
      queryClient.setQueriesData(CUSTOMERS, (old) => old?.filter((c) => c.id !== id));
      queryClient.invalidateQueries({ queryKey: ['trash'] });
      if (!quiet) toast.success('ลบลูกค้าแล้ว', { duration: 8000, action: { label: 'เลิกทำ', onClick: () => undo(id) } });
    },
    onError: (error) => toast.error(error.message || 'ลบลูกค้าไม่ได้'),
  });
}
