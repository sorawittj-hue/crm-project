import { supabase } from '../utils/supabase';
import { fetchAllRows, getRequiredUserId } from './sessionScope';

const COLUMNS = 'id, source, code, name, brand, kind, spec, price, url, updated_at';
const BATCH = 200;

const clean = ({ code = '', name, brand = '', kind = 'other', spec = '', price = null, url = '' }) => ({
  code: code.trim(), name: name.trim(), brand: brand.trim(), kind, spec: spec.trim(), price: Number(price) || null, url: url.trim(),
});
/** The same code is the same product. One without a code is always new. */
const keyFor = (owner, code) => `${owner}:${code.trim().toLowerCase() || crypto.randomUUID()}`;
const reason = (error) => (error.code === '23505' ? 'มีสินค้ารหัสนี้ในคลังแล้ว' : 'บันทึกสินค้าไม่ได้ ลองใหม่อีกครั้ง');

/** The person's own products and the web shop's. */
export async function fetchProducts() {
  try {
    const rows = await fetchAllRows(() => supabase.from('products').select(COLUMNS).order('id'));
    return rows.map((row) => ({ ...row, price: row.price === null ? null : Number(row.price) }));
  } catch {
    throw new Error('โหลดคลังสินค้าไม่ได้');
  }
}

export async function addProduct(product) {
  const owner = await getRequiredUserId();
  const row = clean(product);
  const { data, error } = await supabase.from('products').insert({ ...row, owner_id: owner, key: keyFor(owner, row.code) }).select(COLUMNS).single();
  if (error) throw new Error(reason(error));
  return data;
}

export async function updateProduct(id, product) {
  const owner = await getRequiredUserId();
  const row = clean(product);
  const { data, error } = await supabase.from('products')
    .update({ ...row, key: keyFor(owner, row.code), updated_at: new Date().toISOString() })
    .eq('id', id).eq('owner_id', owner).select(COLUMNS).single();
  if (error) throw new Error(reason(error));
  return data;
}

export async function deleteProducts(ids) {
  for (let i = 0; i < ids.length; i += BATCH) {
    const { error } = await supabase.from('products').delete().in('id', ids.slice(i, i + BATCH)).eq('source', 'own');
    if (error) throw new Error('ลบสินค้าไม่ได้');
  }
}

/** Adds products, replacing the ones whose code is already there. Returns the products that could not be saved. */
export async function importProducts(products, onProgress) {
  const owner = await getRequiredUserId();
  const updated_at = new Date().toISOString();
  const failed = [];
  for (let i = 0; i < products.length; i += BATCH) {
    const batch = products.slice(i, i + BATCH);
    const { error } = await supabase.from('products')
      .upsert(batch.map(clean).map((row) => ({ ...row, owner_id: owner, key: keyFor(owner, row.code), updated_at })), { onConflict: 'key' });
    if (error) failed.push(...batch);
    onProgress?.(Math.min(products.length, i + BATCH) - failed.length);
  }
  return failed;
}
