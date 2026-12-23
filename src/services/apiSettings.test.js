import { describe, expect, it, vi } from 'vitest';

vi.mock('../utils/supabase', () => ({ supabase: {} }));
const { cleanSettings } = await import('./apiSettings');

describe('cleanSettings', () => {
  it('writes only what was changed, so one section cannot reset another', () => {
    expect(cleanSettings({ integrations: { telegram: { enabled: true } } })).toEqual({ integrations: { telegram: { enabled: true } } });
    expect(cleanSettings({ monthly_target: '5000000' })).toEqual({ monthly_target: 5000000 });
  });
  it('keeps an explicit off switch', () => {
    expect(cleanSettings({ disable_ai: false })).toEqual({ disable_ai: false });
  });
});
