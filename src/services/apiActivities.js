import { supabase } from '../utils/supabase';
import { fetchAllRows, getRequiredUserId } from './sessionScope';

/** Newest first. Pass a deal to read only that deal's history. */
export async function fetchActivities(dealId) {
  try {
    const userId = await getRequiredUserId();
    return await fetchAllRows(() => {
      const query = supabase.from('activities').select('*').eq('owner_id', userId);
      return (dealId ? query.eq('deal_id', dealId) : query).order('created_at', { ascending: false }).order('id');
    });
  } catch (error) {
    console.error('Error fetching activities:', error);
    throw new Error('โหลดกิจกรรมไม่ได้: ' + error.message);
  }
}

export async function addActivity(activityData) {
  try {
    if (!activityData.type || !activityData.title) {
      throw new Error('กรุณาระบุประเภทและหัวข้อกิจกรรม');
    }
    const userId = await getRequiredUserId();
    const { data, error } = await supabase.from('activities').insert({
      owner_id: userId,
      deal_id: activityData.deal_id || null,
      customer_id: activityData.customer_id || null,
      type: activityData.type,
      title: activityData.title.trim(),
      description: activityData.description?.trim() || null,
      scheduled_at: activityData.scheduled_at || null,
      completed_at: activityData.completed_at || null,
      result: activityData.result || null,
      created_by: activityData.created_by ?? userId,
      metadata: activityData.metadata || {},
    }).select().single();
    if (error) throw error;
    return data;
  } catch (error) {
    console.error('Error creating activity:', error);
    throw new Error('บันทึกกิจกรรมไม่ได้: ' + error.message);
  }
}

export async function deleteActivity(id) {
  const { error } = await supabase.from('activities').delete().eq('id', id);
  if (error) {
    console.error('Error deleting activity:', error);
    throw new Error('ลบกิจกรรมไม่ได้: ' + error.message);
  }
  return true;
}

export async function updateActivity(id, updates) {
  const { data, error } = await supabase.from('activities').update(updates).eq('id', id).select().maybeSingle();
  if (error || !data) {
    console.error('Error updating activity:', error);
    throw new Error('แก้ไขกิจกรรมไม่ได้: ' + (error?.message || 'ไม่พบรายการนี้'));
  }
  return data;
}
