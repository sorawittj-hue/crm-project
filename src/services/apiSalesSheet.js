import { supabase } from '../utils/supabase';
import { toISODate } from '../utils/workQueue';
import { getRequiredUserId } from './sessionScope';

const TABLE = 'sales_sheet_days';
const CHECKS = 'sales_sheet_checks';
const HISTORY_DAYS = 45;

/** The saved readings of one year, newest first. The first one holds the current figures. */
export async function fetchSalesSheet(year) {
  const userId = await getRequiredUserId();
  const { data, error } = await supabase
    .from(TABLE).select('day, data, file_name, read_at')
    .eq('owner_id', userId).eq('year', year)
    .order('day', { ascending: false }).limit(HISTORY_DAYS);
  if (error) {
    console.error('Unable to load the sales file figures:', error);
    throw new Error('โหลดยอดจากไฟล์ไม่ได้');
  }
  return data;
}

/** When the newest saved reading of a year was last changed in Excel, in milliseconds. Null when nothing is saved. */
export async function fetchSavedFileTime(year) {
  const userId = await getRequiredUserId();
  const { data, error } = await supabase
    .from(TABLE).select('file_modified_at')
    .eq('owner_id', userId).eq('year', year)
    .order('day', { ascending: false }).limit(1).maybeSingle();
  if (error) throw error;
  return data && new Date(data.file_modified_at || 0).getTime();
}

/** Saves today's reading. Reading again on the same day replaces it. */
export async function saveSalesSheet({ data, fileName, modified }) {
  const userId = await getRequiredUserId();
  const now = new Date();
  const { error } = await supabase.from(TABLE).upsert({
    owner_id: userId, year: data.year, day: toISODate(now), data,
    file_name: fileName, file_modified_at: new Date(modified).toISOString(), read_at: now.toISOString(),
  }, { onConflict: 'owner_id,year,day' });
  if (error) throw error;
}

/** Forgets the file. Without one there is nothing left to type anywhere, so no deal stays waiting. */
export async function deleteSalesSheet() {
  const userId = await getRequiredUserId();
  const { error: dealsError } = await supabase.from('deals').update({ sheet_pending: false }).eq('owner_id', userId).eq('sheet_pending', true);
  if (dealsError) throw dealsError;
  for (const table of [TABLE, CHECKS]) {
    const { error } = await supabase.from(table).delete().eq('owner_id', userId);
    if (error) throw error;
  }
}

/** `{ person, amounts }`: how much of each month of the file is accounted for. Null when the year has not started. */
export async function fetchSheetCheck(year) {
  const userId = await getRequiredUserId();
  const { data, error } = await supabase.from(CHECKS).select('person, amounts').eq('owner_id', userId).eq('year', year).maybeSingle();
  if (error) throw error;
  return data;
}

export async function saveSheetCheck(year, person, amounts) {
  const userId = await getRequiredUserId();
  const { error } = await supabase.from(CHECKS)
    .upsert({ owner_id: userId, year, person, amounts, updated_at: new Date().toISOString() }, { onConflict: 'owner_id,year' });
  if (error) throw error;
}
