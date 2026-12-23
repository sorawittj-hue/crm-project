// Extra fields shown on every deal. Definitions live in this browser; values are stored on the deal.
const STORAGE_KEY = 'crm_custom_fields';

export function loadCustomFields(storage = globalThis.localStorage) {
  try {
    const fields = JSON.parse(storage?.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(fields) ? fields : [];
  } catch {
    return [];
  }
}

export function saveCustomFields(fields, storage = globalThis.localStorage) {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(fields));
  } catch {
    // Storage is full or blocked
  }
}

/** Thai names have no a–z to build a key from, so those get a numbered key instead. */
export function addCustomField(fields, label, type = 'text') {
  const name = label.trim();
  const base = name.toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, '').replace(/^_+|_+$/g, '') || 'field';
  const taken = new Set(fields.map((f) => f.key));
  let key = base;
  for (let n = 2; taken.has(key); n += 1) key = `${base}_${n}`;
  return [...fields, { key, label: name, type }];
}
