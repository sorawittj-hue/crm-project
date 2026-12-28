import { supabase } from '../utils/supabase';
import { fetchAllRows, getRequiredUserId } from './sessionScope';
import { toISODate } from '../utils/workQueue';

const STAGES = ['lead', 'contact', 'proposal', 'negotiation', 'won', 'lost'];

// Columns people can change. Anything else (computed scores, joins) is left out of the request.
const EDITABLE = new Set([
  'title', 'company', 'customer_id', 'value', 'stage', 'probability', 'assigned_to', 'contact', 'contact_email',
  'contact_phone', 'description', 'source', 'priority', 'expected_close_date', 'actual_close_date', 'last_activity',
  'next_step', 'tags', 'metadata', 'lost_reason', 'won_reason', 'is_recurring', 'renewal_date', 'sheet_pending',
]);

const failed = (action, error) => {
  console.error(`${action}:`, error);
  return new Error(`${action}: ${error.message}`);
};

const cleanPhone = (phone) => phone?.trim().replace(/[^\d+x()-]/g, '') || null;

function validate(deal) {
  if (deal.contact_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(deal.contact_email.trim())) throw new Error('รูปแบบอีเมลผู้ติดต่อไม่ถูกต้อง');
  if (deal.stage && !STAGES.includes(deal.stage)) throw new Error('ขั้นตอนดีลไม่ถูกต้อง');
  if (deal.probability < 0 || deal.probability > 100) throw new Error('โอกาสปิดต้องอยู่ระหว่าง 0 ถึง 100');
}

/** All deals of the signed-in person, newest first. */
export async function fetchDeals() {
  try {
    const userId = await getRequiredUserId();
    return await fetchAllRows(() => supabase
      .from('deals').select('*').eq('owner_id', userId).is('deleted_at', null)
      .order('created_at', { ascending: false }).order('id'));
  } catch (error) {
    throw failed('โหลดดีลไม่ได้', error);
  }
}

/** Another person's deals, for the team page. The database lets only admins read these. */
export async function fetchMemberDeals(ownerId) {
  try {
    return await fetchAllRows(() => supabase
      .from('deals').select('id, title, company, value, stage, next_step, expected_close_date, actual_close_date, updated_at')
      .eq('owner_id', ownerId).is('deleted_at', null)
      .order('value', { ascending: false }).order('id'));
  } catch (error) {
    throw failed('โหลดดีลไม่ได้', error);
  }
}

/** Everything a new row needs. A deal added as already closed gets today when no date is given. */
function toRow(deal, userId) {
  validate(deal);
  const closed = deal.stage === 'won' || deal.stage === 'lost';
  return {
    owner_id: userId,
    title: deal.title?.trim() || 'ดีลไม่มีชื่อ',
    company: deal.company?.trim() || null,
    customer_id: deal.customer_id || null,
    value: Number(deal.value) || 0,
    stage: deal.stage || 'lead',
    probability: deal.probability || 0,
    assigned_to: deal.assigned_to ?? userId,
    contact: deal.contact?.trim() || null,
    contact_email: deal.contact_email?.trim() || null,
    contact_phone: cleanPhone(deal.contact_phone),
    description: deal.description?.trim() || null,
    source: deal.source || 'inbound',
    priority: deal.priority || 'medium',
    expected_close_date: deal.expected_close_date || null,
    actual_close_date: closed ? deal.actual_close_date || toISODate(new Date()) : null,
    won_reason: deal.stage === 'won' ? deal.won_reason || null : null,
    lost_reason: deal.stage === 'lost' ? deal.lost_reason || null : null,
    is_recurring: Boolean(deal.is_recurring),
    renewal_date: deal.renewal_date || null,
    last_activity: deal.last_activity || new Date().toISOString(),
    next_step: deal.next_step || null,
    tags: deal.tags || [],
    metadata: deal.metadata || {},
    sheet_pending: deal.stage === 'won' && Boolean(deal.sheet_pending),
  };
}

export async function addDeal(deal) {
  if (!deal.title?.trim()) throw new Error('กรุณาระบุชื่อดีล');
  try {
    const { data, error } = await supabase.from('deals').insert(toRow(deal, await getRequiredUserId())).select().single();
    if (error) throw error;
    return data;
  } catch (error) {
    throw failed('เพิ่มดีลไม่ได้', error);
  }
}

export async function addMultipleDeals(deals) {
  if (!Array.isArray(deals) || !deals.length) throw new Error('ยังไม่มีดีลให้บันทึก');
  try {
    const userId = await getRequiredUserId();
    const { data, error } = await supabase.from('deals').insert(deals.map((deal) => toRow(deal, userId))).select();
    if (error) throw error;
    return data;
  } catch (error) {
    throw failed('เพิ่มดีลไม่ได้', error);
  }
}

export async function updateDeal({ id, ...updates }) {
  if (!id) throw new Error('ไม่พบดีลนี้');
  try {
    validate(updates);
    const row = Object.fromEntries(Object.entries(updates).filter(([key]) => EDITABLE.has(key)));
    if (row.contact_phone !== undefined) row.contact_phone = cleanPhone(row.contact_phone);
    if (row.stage === 'won' || row.stage === 'lost') row.actual_close_date ||= toISODate(new Date());
    if (row.stage && row.stage !== 'won') row.sheet_pending = false;
    const { data, error } = await supabase.from('deals').update({ ...row, updated_at: new Date().toISOString() }).eq('id', id).select().maybeSingle();
    if (error) throw error;
    if (!data) throw new Error('ไม่พบดีลนี้ อาจถูกลบไปแล้ว');
    return data;
  } catch (error) {
    throw failed('บันทึกดีลไม่ได้', error);
  }
}

/** Marks won deals as waiting to be typed into the sales file, or as already in it. */
export async function setSheetPending(ids, pending) {
  const { error } = await supabase.from('deals').update({ sheet_pending: pending }).in('id', ids);
  if (error) throw failed('บันทึกดีลไม่ได้', error);
}

// ---- Trash ---------------------------------------------------------------------

const setDeleted = async (ids, deletedAt) => {
  // Long id lists go in the address of the request, so send them in parts
  for (let i = 0; i < ids.length; i += 100) {
    const { error } = await supabase.from('deals').update({ deleted_at: deletedAt, updated_at: new Date().toISOString() }).in('id', ids.slice(i, i + 100));
    if (error) throw error;
  }
};

/** Moves deals to the trash. */
export async function deleteDeals(ids) {
  if (!Array.isArray(ids) || !ids.length) throw new Error('ยังไม่ได้เลือกดีล');
  try {
    await setDeleted(ids, new Date().toISOString());
    return true;
  } catch (error) {
    throw failed('ลบดีลไม่ได้', error);
  }
}

export async function restoreDeals(ids) {
  try {
    await setDeleted(ids, null);
    return true;
  } catch (error) {
    throw failed('กู้คืนดีลไม่ได้', error);
  }
}
