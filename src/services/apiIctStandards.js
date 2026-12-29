import { supabase } from '../utils/supabase';

const COLUMNS = 'id, key, label, announced, items, notes, file_name, created_at';

export async function fetchIctStandards() {
  const { data, error } = await supabase.from('ict_standards').select(COLUMNS).order('key', { ascending: false });
  if (error) throw new Error('โหลดเกณฑ์ที่อัปเดตไว้ไม่ได้');
  return data || [];
}

/** One row per edition: reading the same edition again replaces it. */
export async function saveIctStandard({ key, label, announced, items, notes, file_name }) {
  const { data, error } = await supabase
    .from('ict_standards')
    .upsert({ key, label, announced, items, notes, file_name }, { onConflict: 'key' })
    .select(COLUMNS)
    .single();
  if (error) throw new Error(error.code === '42501' ? 'เฉพาะแอดมินที่อัปเดตเกณฑ์ได้' : 'บันทึกเกณฑ์ไม่ได้ ลองใหม่อีกครั้ง');
  return data;
}

export async function deleteIctStandard(id) {
  const { data, error } = await supabase.from('ict_standards').delete().eq('id', id).select('id');
  if (error || !data?.length) throw new Error('ลบเกณฑ์ไม่ได้');
}
