import { supabase } from '../utils/supabase';
import { fetchAllRows } from './sessionScope';

// In restore order: a deal points to a customer, an activity to a deal
const TABLES = ['customers', 'deals', 'activities', 'team_members', 'monthly_sales', 'sales_sheet_days', 'sales_sheet_checks', 'email_templates', 'products'];
// Matched by what they are about instead of by id
const OTHER_KEYS = { monthly_sales: 'owner_id,year,month', sales_sheet_days: 'owner_id,year,day', sales_sheet_checks: 'owner_id,year', products: 'key' };
const RESTORE_BATCH = 200;

/** Everything the person owns, as one object. API keys of connected services are left out. */
export async function exportWorkspaceData(userId) {
  if (!userId) throw new Error('กรุณาเข้าสู่ระบบก่อนสำรองข้อมูล');
  const rows = await Promise.all(TABLES.map((table) => fetchAllRows(() => supabase.from(table).select('*').eq('owner_id', userId).order('id'))));
  const { data: settings, error } = await supabase
    .from('app_settings')
    .select('monthly_target, company_name, company_industry, company_profile, preferences')
    .eq('id', userId)
    .maybeSingle();
  if (error) throw error;
  return {
    version: '2.0',
    export_date: new Date().toISOString(),
    owner_id: userId,
    data: { ...Object.fromEntries(TABLES.map((table, i) => [table, rows[i]])), settings: settings || null },
  };
}

/** Puts a backup back: matching rows are replaced, missing rows return, rows made since then stay. */
export async function restoreWorkspaceData(backup, userId) {
  if (!userId) throw new Error('กรุณาเข้าสู่ระบบก่อนกู้คืนข้อมูล');
  if (!backup?.data) throw new Error('ไฟล์นี้ไม่ใช่ไฟล์สำรองของระบบ');

  const own = prepareRestore(backup, userId);
  for (const table of TABLES) {
    const rows = own[table] || [];
    const onConflict = OTHER_KEYS[table] || 'id';
    for (let i = 0; i < rows.length; i += RESTORE_BATCH) {
      const { error } = await supabase.from(table).upsert(rows.slice(i, i + RESTORE_BATCH), { onConflict });
      if (error) throw new Error(`กู้คืน ${table} ไม่ได้: ${error.message}`);
    }
  }
  if (own.settings) {
    const { error } = await supabase.from('app_settings').upsert({ ...own.settings, id: userId, owner_id: userId }, { onConflict: 'id' });
    if (error) throw new Error(`กู้คืนการตั้งค่าไม่ได้: ${error.message}`);
  }
}

/**
 * Rows ready to save for this account. A backup taken in another account gets new ids,
 * because the old ids still belong to the other person's rows.
 */
export function prepareRestore(backup, userId, newId = () => crypto.randomUUID()) {
  const foreign = Boolean(backup.owner_id) && backup.owner_id !== userId;
  const ids = new Map();
  const mapId = (id) => {
    if (!foreign || !id) return id ?? null;
    if (id === backup.owner_id) return userId;
    if (!ids.has(id)) ids.set(id, newId());
    return ids.get(id);
  };
  const result = { settings: foreign ? null : backup.data.settings || null };
  for (const table of TABLES) {
    result[table] = (backup.data[table] || []).map((row) => {
      const copy = { ...row, id: mapId(row.id), owner_id: userId };
      if (OTHER_KEYS[table]) delete copy.id;
      if (table === 'products') copy.key = `${userId}:${String(row.key).split(':').slice(1).join(':')}`;
      for (const link of ['customer_id', 'deal_id', 'assigned_to']) if (link in copy) copy[link] = mapId(copy[link]);
      if (foreign && 'created_by' in copy) copy.created_by = userId;
      return copy;
    });
  }
  // The owner's own team entry already exists in the account
  if (foreign) result.team_members = result.team_members.filter((row) => row.id !== userId);
  return result;
}

// Factory Reset - delete all user data
export async function factoryResetWorkspace(userId) {
  if (!userId) throw new Error('กรุณาเข้าสู่ระบบก่อนล้างข้อมูล');

  // Delete in reverse order of relationships
  for (const table of ['activities', 'deals', 'customers']) {
    const { error } = await supabase.from(table).delete().eq('owner_id', userId);
    if (error) throw new Error(`ล้างข้อมูล ${table} ไม่ได้: ${error.message}`);
  }

  return true;
}
