import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { 
  fetchMyProfile, 
  fetchAllProfiles, 
  updateProfileRole, 
  updateMyPersonalTarget,
  updateProfileSubscription,
  fetchTeamOverview,
  fetchApprovedEmails,
} from '../services/apiUserProfiles';

import { useToast } from '../components/ui/Toast';

export function useMyProfile(userId) {
  return useQuery({
    queryKey: ['my_profile', userId],
    queryFn: fetchMyProfile,
    enabled: !!userId,
    staleTime: 5 * 60_000,
  });
}

export function useAllProfiles() {
  return useQuery({
    queryKey: ['all_profiles'],
    queryFn: fetchAllProfiles,
    staleTime: 60_000,
  });
}

export function useUpdateProfileRole() {
  const queryClient = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: ({ id, role }) => updateProfileRole(id, role),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['all_profiles'] });
      toast.success('เปลี่ยนสิทธิ์แล้ว');
    },
    onError: () => toast.error('เปลี่ยนสิทธิ์ไม่ได้'),
  });
}

export function useUpdateMyPersonalTarget() {
  const queryClient = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: ({ userId, target }) => updateMyPersonalTarget(userId, target),
    onSuccess: (_, { userId }) => {
      queryClient.invalidateQueries({ queryKey: ['my_profile', userId] });
      toast.success('บันทึกเป้าหมายส่วนตัวแล้ว');
    },
    onError: () => toast.error('ไม่สามารถบันทึกเป้าหมายได้'),
  });
}

export function useUpdateProfileSubscription() {
  const queryClient = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: ({ id, planType, trialEndsAt }) => updateProfileSubscription(id, planType, trialEndsAt),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['all_profiles'] });
      queryClient.invalidateQueries({ queryKey: ['my_profile'] });
      toast.success('อัปเดตสิทธิ์สมาชิกเรียบร้อยแล้ว');
    },
    onError: (err) => toast.error('ไม่สามารถอัปเดตสิทธิ์ได้: ' + err.message),
  });
}

export function useApprovedEmails() {
  return useQuery({ queryKey: ['approved_emails'], queryFn: fetchApprovedEmails, staleTime: 60_000 });
}

export function useTeamOverview() {
  return useQuery({ queryKey: ['team_overview'], queryFn: fetchTeamOverview, staleTime: 60_000, refetchOnWindowFocus: true });
}

const PEOPLE = ['all_profiles', 'approved_emails', 'team_overview', 'my_profile'];

/** An admin action on someone's account: runs it, says what happened, and reloads the people lists. */
export function useMemberAction() {
  const queryClient = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: ({ run }) => run(),
    onSuccess: (result, { done }) => toast.success(typeof done === 'function' ? done(result) : done),
    onError: (error) => toast.error(/registered|already exists/i.test(error.message) ? 'อีเมลนี้มีบัญชีอยู่แล้ว' : error.message),
    onSettled: () => PEOPLE.forEach((key) => queryClient.invalidateQueries({ queryKey: [key] })),
  });
}
