import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { fetchEmailTemplates, addEmailTemplate, updateEmailTemplate, deleteEmailTemplate } from '../services/apiEmailTemplates';
import { useToast } from '../components/ui/Toast';
import { localTemplates } from '../lib/localDb';
import { useSubscription } from './useSubscription';

export function useEmailTemplates() {
  const { isGuestAccount } = useSubscription();
  return useQuery({
    queryKey: ['email_templates', isGuestAccount],
    queryFn: async () => (isGuestAccount ? localTemplates.list() : fetchEmailTemplates()),
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });
}

export function useAddEmailTemplate() {
  const qc = useQueryClient();
  const toast = useToast();
  const { isGuestAccount } = useSubscription();
  return useMutation({
    mutationFn: async (template) => (isGuestAccount ? localTemplates.add(template) : addEmailTemplate(template)),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['email_templates'] });
      toast.success('เพิ่มแม่แบบแล้ว');
    },
    onError: () => toast.error('เพิ่มแม่แบบไม่สำเร็จ'),
  });
}

export function useUpdateEmailTemplate() {
  const qc = useQueryClient();
  const toast = useToast();
  const { isGuestAccount } = useSubscription();
  return useMutation({
    mutationFn: async ({ id, ...updates }) => (isGuestAccount ? localTemplates.update(id, updates) : updateEmailTemplate({ id, ...updates })),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['email_templates'] });
      toast.success('บันทึกแม่แบบแล้ว');
    },
    onError: () => toast.error('บันทึกแม่แบบไม่สำเร็จ'),
  });
}

export function useDeleteEmailTemplate() {
  const qc = useQueryClient();
  const toast = useToast();
  const { isGuestAccount } = useSubscription();
  return useMutation({
    mutationFn: async (id) => (isGuestAccount ? localTemplates.purge([id]) : deleteEmailTemplate(id)),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['email_templates'] });
      toast.success('ลบแม่แบบแล้ว');
    },
    onError: () => toast.error('ลบแม่แบบไม่สำเร็จ'),
  });
}
