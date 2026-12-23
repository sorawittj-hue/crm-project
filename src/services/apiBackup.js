import { supabase } from '../utils/supabase';

// Export all user data from Supabase into a JSON object
export async function exportWorkspaceData(userId) {
  if (!userId) throw new Error('กรุณาเข้าสู่ระบบก่อนสำรองข้อมูล');

  const [
    { data: deals, error: errDeals },
    { data: customers, error: errCustomers },
    { data: activities, error: errActivities },
  ] = await Promise.all([
    supabase.from('deals').select('*').eq('owner_id', userId),
    supabase.from('customers').select('*').eq('owner_id', userId),
    supabase.from('activities').select('*').eq('owner_id', userId)
  ]);

  if (errDeals) throw errDeals;
  if (errCustomers) throw errCustomers;
  if (errActivities) throw errActivities;

  return {
    version: '1.0',
    export_date: new Date().toISOString(),
    owner_id: userId,
    data: {
      deals: deals || [],
      customers: customers || [],
      activities: activities || []
    }
  };
}

// Restore data by inserting/overwriting records using Supabase upsert
export async function restoreWorkspaceData(parsedJson, userId) {
  if (!userId) throw new Error('กรุณาเข้าสู่ระบบก่อนกู้คืนข้อมูล');
  if (!parsedJson || !parsedJson.data) throw new Error('ไฟล์นี้ไม่ใช่ไฟล์สำรองของระบบ');

  const { deals = [], customers = [], activities = [] } = parsedJson.data;

  // Validate ownership
  if (parsedJson.owner_id && parsedJson.owner_id !== userId) {
    console.warn("Backup file belongs to a different user ID. It will be imported the current user.");
  }

  // Ensure all records have the correct owner_id for safety
  const safeCustomers = customers.map(c => ({ ...c, owner_id: userId }));
  const safeDeals = deals.map(d => ({ ...d, owner_id: userId }));
  const safeActivities = activities.map(a => ({ ...a, owner_id: userId }));

  // We should upsert in order: Customers -> Deals -> Activities (to respect foreign keys if any, though Supabase might not enforce strict FK if not configured, but it's best practice)
  
  if (safeCustomers.length > 0) {
    const { error } = await supabase.from('customers').upsert(safeCustomers);
    if (error) throw new Error(`กู้คืนลูกค้าไม่ได้: ${error.message}`);
  }

  if (safeDeals.length > 0) {
    const { error } = await supabase.from('deals').upsert(safeDeals);
    if (error) throw new Error(`กู้คืนดีลไม่ได้: ${error.message}`);
  }

  if (safeActivities.length > 0) {
    const { error } = await supabase.from('activities').upsert(safeActivities);
    if (error) throw new Error(`กู้คืนกิจกรรมไม่ได้: ${error.message}`);
  }

  return {
    customersCount: safeCustomers.length,
    dealsCount: safeDeals.length,
    activitiesCount: safeActivities.length
  };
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
