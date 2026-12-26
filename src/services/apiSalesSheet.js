import { supabase } from '../utils/supabase';
import { toISODate } from '../utils/workQueue';
import { getRequiredUserId } from './sessionScope';

const TABLE = 'sales_sheet_days';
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

export async function deleteSalesSheet() {
  const userId = await getRequiredUserId();
  const { error } = await supabase.from(TABLE).delete().eq('owner_id', userId);
  if (error) throw error;
}
