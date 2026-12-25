import { describe, expect, it } from 'vitest';
import { syncPreferences } from './preferences';

const memory = (initial = {}) => {
  const data = { ...initial };
  return { data, getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v; }, removeItem: (k) => { delete data[k]; } };
};
const FIELDS = 'crm_custom_fields';

describe('syncPreferences', () => {
  it('takes the account version when there is one', () => {
    const storage = memory({ [FIELDS]: '[]' });
    expect(syncPreferences('me', { customFields: [{ key: 'po' }] }, storage)).toBeNull();
    expect(storage.data[FIELDS]).toBe('[{"key":"po"}]');
  });

  it('offers settings that were only in this browser to the account', () => {
    const storage = memory({ [FIELDS]: '[{"key":"po"}]' });
    expect(syncPreferences('me', {}, storage)).toEqual({ customFields: [{ key: 'po' }] });
  });

  it('never passes one person\'s settings on to the next person on the same browser', () => {
    const storage = memory({ [FIELDS]: '[{"key":"po"}]', 'crm.preferencesOwner': 'someone' });
    expect(syncPreferences('me', {}, storage)).toBeNull();
    expect(storage.data[FIELDS]).toBeUndefined();
  });

  it('keeps the desktop alert switch per browser, because the permission is too', () => {
    const storage = memory({ 'crm.notificationSettings.v1': '{"desktopEnabled":true,"soundEnabled":true}' });
    syncPreferences('me', { notifications: { soundEnabled: false, desktopEnabled: false } }, storage);
    expect(JSON.parse(storage.data['crm.notificationSettings.v1'])).toEqual({ soundEnabled: false, desktopEnabled: true });
  });
});
