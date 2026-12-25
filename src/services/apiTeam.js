import { supabase } from '../utils/supabase';
import { DEFAULT_MEMBER_TARGET, ensureOwnerTeamMember, getRequiredUserId } from './sessionScope';

const failed = (action, error) => {
  console.error(`${action}:`, error);
  return new Error(`${action}: ${error.message}`);
};

export async function fetchTeamMembers() {
  const userId = await getRequiredUserId();
  await ensureOwnerTeamMember();
  const { data, error } = await supabase
    .from('team_members')
    .select('*')
    .eq('owner_id', userId)
    .order('created_at', { ascending: true });
  if (error) throw failed('โหลดรายชื่อทีมไม่ได้', error);
  return data || [];
}

export async function updateTeamMember({ id, ...updates }) {
  if (!id) throw new Error('ไม่พบสมาชิกคนนี้');
  const row = { updated_at: new Date().toISOString() };
  for (const key of ['name', 'role', 'email', 'phone']) {
    if (updates[key] !== undefined) row[key] = updates[key]?.trim() || null;
  }
  if (updates.goal !== undefined) row.goal = Number(updates.goal) || 0;
  if (updates.color) row.color = updates.color;
  const { data, error } = await supabase.from('team_members').update(row).eq('id', id).select().single();
  if (error) throw failed('บันทึกสมาชิกไม่ได้', error);
  return data;
}

export async function addTeamMember(member) {
  const name = member.name?.trim();
  if (!name) throw new Error('กรุณาระบุชื่อสมาชิก');
  const { data, error } = await supabase.from('team_members').insert({
    id: crypto.randomUUID(),
    owner_id: await getRequiredUserId(),
    name,
    role: member.role?.trim() || 'Member',
    email: member.email?.trim() || null,
    phone: member.phone?.trim() || null,
    goal: Number(member.goal) || DEFAULT_MEMBER_TARGET,
    color: member.color || 'bg-brand',
    icon_type: 'UserCheck',
    is_active: true,
  }).select().single();
  if (error) throw failed('เพิ่มสมาชิกไม่ได้', error);
  return data;
}

export async function deleteTeamMember(id) {
  if (!id) throw new Error('ไม่พบสมาชิกคนนี้');
  if (id === await getRequiredUserId()) throw new Error('ลบเจ้าของบัญชีไม่ได้');
  const { error } = await supabase.from('team_members').delete().eq('id', id);
  if (error) throw failed('ลบสมาชิกไม่ได้', error);
  return true;
}
