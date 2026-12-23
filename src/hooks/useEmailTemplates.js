import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { fetchEmailTemplates, addEmailTemplate, updateEmailTemplate, deleteEmailTemplate } from '../services/apiEmailTemplates';
import { useToast } from '../components/ui/Toast';

export function useEmailTemplates() {
  return useQuery({
    queryKey: ['email_templates'],
    queryFn: fetchEmailTemplates,
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });
}

export function useAddEmailTemplate() {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: addEmailTemplate,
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
  return useMutation({
    mutationFn: updateEmailTemplate,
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
  return useMutation({
    mutationFn: deleteEmailTemplate,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['email_templates'] });
      toast.success('ลบแม่แบบแล้ว');
    },
    onError: () => toast.error('ลบแม่แบบไม่สำเร็จ'),
  });
}
