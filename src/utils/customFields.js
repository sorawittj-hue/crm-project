// Extra fields shown on every deal. Definitions follow the account; values are stored on the deal.
export const CUSTOM_FIELDS_STORAGE_KEY = 'crm_custom_fields';

export function loadCustomFields(storage = globalThis.localStorage) {
  try {
    const fields = JSON.parse(storage?.getItem(CUSTOM_FIELDS_STORAGE_KEY) || '[]');
    return Array.isArray(fields) ? fields : [];
  } catch {
    return [];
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
