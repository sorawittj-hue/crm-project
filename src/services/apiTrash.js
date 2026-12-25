import { supabase } from '../utils/supabase';
import { getRequiredUserId } from './sessionScope';

/** Deleted deals and customers as one list, latest first. */
export function toTrashItems(deals, customers) {
  return [
    ...deals.map((d) => ({ kind: 'deal', id: d.id, name: d.title, detail: d.company, value: d.value, deletedAt: d.deleted_at })),
    ...customers.map((c) => ({ kind: 'customer', id: c.id, name: c.company || c.name, detail: c.company && c.name !== c.company ? c.name : '', deletedAt: c.deleted_at })),
  ].sort((a, b) => b.deletedAt.localeCompare(a.deletedAt));
}

/** What the signed-in person deleted. */
export async function fetchTrash() {
  const userId = await getRequiredUserId();
  const read = (table, columns) => supabase.from(table).select(columns).eq('owner_id', userId)
    .not('deleted_at', 'is', null).order('deleted_at', { ascending: false }).limit(200);
  const [deals, customers] = await Promise.all([
    read('deals', 'id, title, company, value, deleted_at'),
    read('customers', 'id, name, company, deleted_at'),
  ]);
  const error = deals.error || customers.error;
  if (error) {
    console.error('Error loading trash:', error);
    throw new Error('โหลดถังขยะไม่ได้');
  }
  return toTrashItems(deals.data, customers.data);
}

/** Removes trashed rows for good. */
export async function purge(kind, ids) {
  const userId = await getRequiredUserId();
  if (kind === 'customer') {
    // Deals keep their company name; only the link goes away
    const { error } = await supabase.from('deals').update({ customer_id: null }).eq('owner_id', userId).in('customer_id', ids);
    if (error) throw new Error('ลบถาวรไม่ได้');
  }
  const { error } = await supabase.from(kind === 'deal' ? 'deals' : 'customers').delete()
    .eq('owner_id', userId).in('id', ids).not('deleted_at', 'is', null);
  if (error) {
    console.error('Error purging:', error);
    throw new Error('ลบถาวรไม่ได้');
  }
}
