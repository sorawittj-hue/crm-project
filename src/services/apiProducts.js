import { supabase } from '../utils/supabase';
import { mergeProduct } from '../utils/products';
import { fetchAllRows, getRequiredUserId } from './sessionScope';

const COLUMNS = 'id, source, code, name, brand, kind, spec, price, url, updated_at';
const BATCH = 200;

const clean = ({ code = '', name, brand = '', kind = 'other', spec = '', price = null, url = '' }) => ({
  code: code.trim(), name: name.trim(), brand: brand.trim(), kind, spec: spec.trim(), price: Number(price) || null, url: url.trim(),
});
const SHOP = 'shop';
/** The same code is the same product. One without a code is always new. `owner` is a member, or SHOP for the company's. */
const keyFor = (owner, code) => `${owner}:${code.trim().toLowerCase() || crypto.randomUUID()}`;
const owned = (owner) => (owner === SHOP ? { source: SHOP, owner_id: null } : { source: 'own', owner_id: owner });
const reason = (error) => (error.code === '23505' ? 'มีสินค้ารหัสนี้ในคลังแล้ว' : 'บันทึกสินค้าไม่ได้ ลองใหม่อีกครั้ง');

/** The person's own products and the company's. */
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

/** Admins change the company's products too, which row level security checks. */
export async function updateProduct(id, product) {
  const owner = product.source === SHOP ? SHOP : await getRequiredUserId();
  const row = clean(product);
  const { data, error } = await supabase.from('products')
    .update({ ...row, key: keyFor(owner, row.code), updated_at: new Date().toISOString() })
    .eq('id', id).eq('source', owned(owner).source).select(COLUMNS).single();
  if (error) throw new Error(reason(error));
  return data;
}

export async function deleteProducts(ids) {
  for (let i = 0; i < ids.length; i += BATCH) {
    const { error } = await supabase.from('products').delete().in('id', ids.slice(i, i + BATCH));
    if (error) throw new Error('ลบสินค้าไม่ได้');
  }
}

/**
 * Adds products and updates the ones whose code is already there. Returns the products that could not be saved.
 * `shared` saves them as the company's, which everyone sees; `replace` then removes the company's products that were not in the list.
 */
export async function importProducts(products, { shared = false, replace = false, onProgress } = {}) {
  const owner = shared ? SHOP : await getRequiredUserId();
  const { source, owner_id } = owned(owner);
  const updated_at = new Date().toISOString();
  const before = (await fetchProducts()).filter((p) => p.source === source);
  const known = new Map(before.filter((p) => p.code).map((p) => [p.code.toLowerCase(), p]));
  const failed = [];
  for (let i = 0; i < products.length; i += BATCH) {
    const batch = products.slice(i, i + BATCH);
    const rows = batch.map((product) => {
      const same = product.code && known.get(product.code.trim().toLowerCase());
      const row = clean(same ? mergeProduct(same, product) : product);
      return { ...row, source, owner_id, key: keyFor(owner, row.code), updated_at };
    });
    const { error } = await supabase.from('products').upsert(rows, { onConflict: 'key' });
    if (error) failed.push(...batch);
    onProgress?.(Math.min(products.length, i + BATCH) - failed.length);
  }
  if (shared && replace && !failed.length) {
    const kept = new Set(products.map((p) => p.code.trim().toLowerCase()).filter(Boolean));
    await deleteProducts(before.filter((p) => !kept.has(p.code.toLowerCase())).map((p) => p.id));
  }
  return failed;
}
