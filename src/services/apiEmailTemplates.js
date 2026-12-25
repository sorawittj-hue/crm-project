import { supabase } from '../utils/supabase';
import { getRequiredUserId } from './sessionScope';

export async function fetchEmailTemplates() {
  const { data, error } = await supabase
    .from('email_templates')
    .select('*')
    .eq('owner_id', await getRequiredUserId())
    .order('created_at', { ascending: false });
  if (error) throw new Error('โหลดแม่แบบไม่ได้');
  return data || [];
}

export async function addEmailTemplate(template) {
  const userId = await getRequiredUserId();
  const { data, error } = await supabase
    .from('email_templates')
    .insert([{ ...template, owner_id: userId, created_by: userId, created_at: new Date().toISOString() }])
    .select();
  if (error) throw new Error('เพิ่มแม่แบบไม่ได้: ' + error.message);
  return data?.[0];
}

export async function updateEmailTemplate({ id, ...updates }) {
  const { data, error } = await supabase
    .from('email_templates')
    .update(updates)
    .eq('id', id)
    .select();
  if (error) throw new Error('บันทึกแม่แบบไม่ได้');
  return data?.[0];
}

export async function deleteEmailTemplate(id) {
  const { error } = await supabase.from('email_templates').delete().eq('id', id);
  if (error) throw new Error('ลบแม่แบบไม่ได้');
  return true;
}
