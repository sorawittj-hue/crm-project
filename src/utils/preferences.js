import { AUTO_TASK_STORAGE_KEY } from './autoTaskSettings';
import { CUSTOM_FIELDS_STORAGE_KEY } from './customFields';
import { NOTIFICATION_STORAGE_KEY } from './notificationSettings';

// Settings the app reads from the browser, and their name in the account
const KEYS = {
  notifications: NOTIFICATION_STORAGE_KEY,
  autoTasks: AUTO_TASK_STORAGE_KEY,
  customFields: CUSTOM_FIELDS_STORAGE_KEY,
};
const OWNER_KEY = 'crm.preferencesOwner';
const CHANGED = 'nova:preferences';

const read = (key, storage) => {
  try {
    return JSON.parse(storage.getItem(key) || 'null');
  } catch {
    return null;
  }
};

/**
 * Brings this browser in line with the account. Returns settings that exist only in this
 * browser and should be saved to the account, or null when there is nothing to save.
 */
export function syncPreferences(userId, account, storage = globalThis.localStorage) {
  const owner = storage.getItem(OWNER_KEY);
  // Someone else used this browser: their settings are not this person's
  if (owner && owner !== userId) Object.values(KEYS).forEach((key) => storage.removeItem(key));
  storage.setItem(OWNER_KEY, userId);

  const onlyHere = {};
  let changed = false;
  for (const [name, key] of Object.entries(KEYS)) {
    const here = read(key, storage);
    if (account?.[name] !== undefined) {
      const next = name === 'notifications' ? { ...account[name], desktopEnabled: Boolean(here?.desktopEnabled) } : account[name];
      if (JSON.stringify(next) !== JSON.stringify(here)) {
        storage.setItem(key, JSON.stringify(next));
        changed = true;
      }
    } else if (here !== null) {
      onlyHere[name] = here;
    }
  }
  if (changed) globalThis.dispatchEvent?.(new Event(CHANGED));
  return Object.keys(onlyHere).length ? onlyHere : null;
}

export function writePreference(name, value, storage = globalThis.localStorage) {
  storage.setItem(KEYS[name], JSON.stringify(value));
  globalThis.dispatchEvent?.(new Event(CHANGED));
}

/** Calls back when the settings in this browser changed. Returns the unsubscribe function. */
export function onPreferencesChange(callback) {
  window.addEventListener(CHANGED, callback);
  return () => window.removeEventListener(CHANGED, callback);
}
