import { supabase } from '../utils/supabase';

export const DEFAULT_MONTHLY_TARGET = 0;
export const DEFAULT_MEMBER_TARGET = 0;

const PAGE_SIZE = 1000; // The API returns at most this many rows at a time

/**
 * Reads every row of a query, page by page.
 * `query` builds a fresh query each time and must sort by something unique.
 */
export async function fetchAllRows(query) {
  const rows = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await query().range(from, from + PAGE_SIZE - 1);
    if (error) throw error;
    rows.push(...(data || []));
    if ((data || []).length < PAGE_SIZE) return rows;
  }
}

export function isMissingColumnError(error) {
  const message = String(error?.message || '');
  return (
    error?.code === 'PGRST204' ||
    error?.code === '42703' ||
    message.includes('schema cache') ||
    message.includes('does not exist')
  );
}

export function getMissingColumnName(error) {
  const message = String(error?.message || '');
  const schemaMatch = message.match(/'([^']+)' column/);
  if (schemaMatch?.[1]) return schemaMatch[1];

  const pgMatch = message.match(/column [^.]+\."?([^"\s]+)"? does not exist/i);
  if (pgMatch?.[1]) return pgMatch[1];

  return null;
}

export function removeMissingColumn(payload, error) {
  const columnName = getMissingColumnName(error);
  if (!columnName || !Object.prototype.hasOwnProperty.call(payload, columnName)) {
    return payload;
  }

  const nextPayload = { ...payload };
  delete nextPayload[columnName];
  return nextPayload;
}

export async function getRequiredUserId() {
  const {
    data: { session },
    error,
  } = await supabase.auth.getSession();

  if (error) {
    console.error('Unable to read Supabase session:', error);
    throw new Error('ตรวจสอบการเข้าสู่ระบบไม่ได้ ลองเข้าสู่ระบบใหม่');
  }

  const userId = session?.user?.id;
  if (!userId) {
    throw new Error('กรุณาเข้าสู่ระบบก่อน');
  }

  return userId;
}

let ownerMember = null; // { userId, ready } for the signed-in person

/** Makes sure the account owner is on their own team list. Asks once per sign-in and never changes an existing row. */
export async function ensureOwnerTeamMember() {
  const { data: { session } } = await supabase.auth.getSession();
  const user = session?.user;
  if (!user?.id) throw new Error('กรุณาเข้าสู่ระบบก่อน');
  if (ownerMember?.userId === user.id) return ownerMember.ready;

  const ready = (async () => {
    const { error } = await supabase.from('team_members').upsert({
      id: user.id,
      owner_id: user.id,
      name: user.user_metadata?.full_name || user.email?.split('@')[0] || 'Owner',
      role: 'Admin',
      email: user.email || null,
      goal: DEFAULT_MONTHLY_TARGET,
      color: 'bg-bad-fill',
      icon_type: 'ShieldCheck',
      is_active: true,
    }, { onConflict: 'id', ignoreDuplicates: true });
    if (error) {
      ownerMember = null;
      console.error('Unable to ensure owner team member:', error);
      throw new Error('เตรียมข้อมูลทีมไม่ได้');
    }
  })();
  ownerMember = { userId: user.id, ready };
  return ready;
}
