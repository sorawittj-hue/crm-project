import { supabase } from '../utils/supabase';
import { fetchAllRows, getRequiredUserId } from './sessionScope';

const TIERS = ['Bronze', 'Silver', 'Gold', 'Platinum'];

// Columns people can change. Anything else (joined deals, computed health) is left out of the request.
const EDITABLE = new Set(['name', 'company', 'email', 'phone', 'address', 'tax_id', 'industry', 'tier', 'notes', 'contacts']);

const failed = (action, error) => {
  console.error(`${action}:`, error);
  return new Error(`${action}: ${error.message}`);
};

const cleanPhone = (phone) => phone?.trim().replace(/[^\d+x()-]/g, '') || null;

function validate(customer) {
  if (customer.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email.trim())) throw new Error('รูปแบบอีเมลไม่ถูกต้อง');
}

/** All customers of the signed-in person, newest first. */
export async function fetchCustomers() {
  try {
    const userId = await getRequiredUserId();
    return await fetchAllRows(() => supabase
      .from('customers').select('*').eq('owner_id', userId).is('deleted_at', null)
      .order('created_at', { ascending: false }).order('id'));
  } catch (error) {
    throw failed('โหลดลูกค้าไม่ได้', error);
  }
}

export async function createCustomer(customer) {
  if (!customer.name?.trim()) throw new Error('กรุณาระบุชื่อลูกค้า');
  try {
    validate(customer);
    const { data, error } = await supabase.from('customers').insert({
      owner_id: await getRequiredUserId(),
      name: customer.name.trim(),
      company: customer.company?.trim() || null,
      email: customer.email?.trim() || null,
      phone: cleanPhone(customer.phone),
      address: customer.address?.trim() || null,
      tax_id: customer.tax_id?.trim() || null,
      industry: customer.industry || null,
      tier: TIERS.includes(customer.tier) ? customer.tier : 'Silver',
      notes: customer.notes?.trim() || null,
      contacts: customer.contacts || [],
    }).select().single();
    if (error) throw error;
    return data;
  } catch (error) {
    throw failed('เพิ่มลูกค้าไม่ได้', error);
  }
}

export async function updateCustomer({ id, ...updates }) {
  if (!id) throw new Error('ไม่พบลูกค้ารายนี้');
  try {
    validate(updates);
    if (updates.tier && !TIERS.includes(updates.tier)) throw new Error('ระดับลูกค้าไม่ถูกต้อง');
    const row = Object.fromEntries(Object.entries(updates).filter(([key]) => EDITABLE.has(key)));
    if (row.phone !== undefined) row.phone = cleanPhone(row.phone);
    const { data, error } = await supabase.from('customers').update({ ...row, updated_at: new Date().toISOString() }).eq('id', id).select().maybeSingle();
    if (error) throw error;
    if (!data) throw new Error('ไม่พบลูกค้ารายนี้ อาจถูกลบไปแล้ว');
    return data;
  } catch (error) {
    throw failed('บันทึกลูกค้าไม่ได้', error);
  }
}

const setDeleted = (ids, deletedAt) => supabase.from('customers').update({ deleted_at: deletedAt, updated_at: new Date().toISOString() }).in('id', ids);

/** Moves a customer to the trash. */
export async function deleteCustomer(id) {
  if (!id) throw new Error('ไม่พบลูกค้ารายนี้');
  const { error } = await setDeleted([id], new Date().toISOString());
  if (error) throw failed('ลบลูกค้าไม่ได้', error);
  return true;
}

export async function restoreCustomers(ids) {
  const { error } = await setDeleted(ids, null);
  if (error) throw failed('กู้คืนลูกค้าไม่ได้', error);
  return true;
}
