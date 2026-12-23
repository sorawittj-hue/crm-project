import { supabase } from '../utils/supabase';
import {
  addOwnerIdIfSupported,
  DEFAULT_MEMBER_TARGET,
  ensureOwnerTeamMember,
  filterRowsByOwner,
  getRequiredUserId,
  isMissingColumnError,
  removeMissingColumn,
} from './sessionScope';

const MEMBER_COLORS = [
  'bg-bad-fill',
  'bg-bad-fill',
  'bg-brand',
  'bg-good-fill',
  'bg-warn-fill',
  'bg-warn-fill',
  'bg-bad-fill',
  'bg-brand',
  'bg-panel',
];

export async function fetchTeamMembers() {
  const userId = await getRequiredUserId();
  await ensureOwnerTeamMember();

  const { data, error } = await supabase
    .from('team_members')
    .select('*')
    .order('created_at', { ascending: true });

  if (error) {
    if (isMissingColumnError(error)) {
      const { data: legacyData, error: legacyError } = await supabase
        .from('team_members')
        .select('*')
        .order('created_at', { ascending: true });

      if (legacyError) {
        return [];
      }

      return legacyData || [];
    }

    console.error('Unable to load team members:', error);
    throw new Error('โหลดรายชื่อทีมไม่ได้');
  }

  return filterRowsByOwner('team_members', data, userId);
}

export async function updateTeamMember({ id, ...updates }) {
  await getRequiredUserId();

  if (!id) {
    throw new Error('ไม่พบสมาชิกคนนี้');
  }

  const payload = {
    name: updates.name?.trim(),
    role: updates.role?.trim(),
    email: updates.email?.trim() || null,
    phone: updates.phone?.trim() || null,
    goal: Number(updates.goal) || 0,
    color: updates.color,
    icon_type: updates.icon_type,
    is_active: updates.is_active ?? true,
    updated_at: new Date().toISOString(),
  };

  Object.keys(payload).forEach((key) => {
    if (payload[key] === undefined) delete payload[key];
  });

  const updateBuilder = supabase
    .from('team_members')
    .update(payload)
    .eq('id', id);

  const { data, error } = await updateBuilder
    .select()
    .single();

  if (error) {
    if (isMissingColumnError(error)) {
      let legacyPayload = removeMissingColumn(payload, error);
      if (legacyPayload === payload) {
        legacyPayload = { ...payload };
      }
      delete legacyPayload.owner_id;

      const { data: legacyData, error: legacyError } = await supabase
        .from('team_members')
        .update(legacyPayload)
        .eq('id', id)
        .select()
        .single();

      if (!legacyError) return legacyData;
    }

    console.error('Unable to update team member:', error);
    throw new Error('บันทึกสมาชิกไม่ได้');
  }

  return data;
}

export async function addTeamMember(member) {
  const userId = await getRequiredUserId();
  const name = member.name?.trim();

  if (!name) {
    throw new Error('กรุณาระบุชื่อสมาชิก');
  }

  const { data: existingMembers, error: countError } = await supabase
    .from('team_members')
    .select('*');

  if (countError) {
    if (!isMissingColumnError(countError)) {
      console.error('Unable to inspect existing team members:', countError);
      throw new Error('เพิ่มสมาชิกไม่ได้');
    }
  }

  const ownedMembers = filterRowsByOwner('team_members', existingMembers, userId);
  const colorIndex = ownedMembers?.length ? ownedMembers.length % MEMBER_COLORS.length : 0;
  let payload = addOwnerIdIfSupported('team_members', {
    id: crypto.randomUUID(),
    name,
    role: member.role?.trim() || 'Member',
    email: member.email?.trim() || null,
    phone: member.phone?.trim() || null,
    goal: Number(member.goal) || DEFAULT_MEMBER_TARGET,
    color: member.color || MEMBER_COLORS[colorIndex],
    icon_type: member.icon_type || 'UserCheck',
    is_active: member.is_active ?? true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }, userId);

  for (let attempt = 0; attempt < 8; attempt += 1) {
    const { data, error } = await supabase
      .from('team_members')
      .insert([payload])
      .select()
      .single();

    if (!error) return data;

    if (!isMissingColumnError(error)) {
      console.error('Unable to add team member:', error);
      throw new Error('เพิ่มสมาชิกไม่ได้: ' + error.message);
    }

    const nextPayload = removeMissingColumn(payload, error);
    if (nextPayload === payload) {
      return payload;
    }

    payload = nextPayload;
  }

  return payload;
}

export async function deleteTeamMember(id) {
  const userId = await getRequiredUserId();

  if (!id) {
    throw new Error('ไม่พบสมาชิกคนนี้');
  }

  if (id === userId) {
    throw new Error('ลบเจ้าของบัญชีไม่ได้');
  }

  const deleteBuilder = supabase
    .from('team_members')
    .delete()
    .eq('id', id);

  const { error } = await deleteBuilder;

  if (error) {
    if (isMissingColumnError(error)) {
      const { error: legacyError } = await supabase.from('team_members').delete().eq('id', id);
      if (!legacyError) return true;
    }

    console.error('Unable to delete team member:', error);
    throw new Error('ลบสมาชิกไม่ได้: ' + error.message);
  }

  return true;
}
