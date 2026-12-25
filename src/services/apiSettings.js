import { supabase } from '../utils/supabase';
import { DEFAULT_MONTHLY_TARGET, DEFAULT_MEMBER_TARGET, getRequiredUserId } from './sessionScope';

const DEFAULTS = {
  monthly_target: DEFAULT_MONTHLY_TARGET,
  member_target: DEFAULT_MEMBER_TARGET,
  company_name: '',
  company_industry: '',
  company_profile: {},
  currency: 'THB',
  fiscal_month_start: 1,
  timezone: 'Asia/Bangkok',
  integrations: {},
  preferences: {},
  disable_ai: false,
};

export async function fetchAppSettings() {
  const userId = await getRequiredUserId();
  const { data, error } = await supabase.from('app_settings').select('*').eq('id', userId).maybeSingle();
  if (error) {
    console.error('Unable to load app settings:', error);
    throw new Error('โหลดการตั้งค่าไม่ได้');
  }
  // The row is made on the first save; until then everyone has the defaults
  return { ...DEFAULTS, id: userId, owner_id: userId, ...data };
}

// How each setting is cleaned before saving. Only the ones in `updates` are written,
// so saving one section never resets another.
const CLEAN = {
  monthly_target: (v) => Number(v) || DEFAULT_MONTHLY_TARGET,
  member_target: (v) => Number(v) || DEFAULT_MEMBER_TARGET,
  company_name: (v) => v ?? '',
  company_industry: (v) => v ?? '',
  company_profile: (v) => v ?? {},
  currency: (v) => v || 'THB',
  fiscal_month_start: (v) => Number(v) || 1,
  timezone: (v) => v || 'Asia/Bangkok',
  integrations: (v) => v ?? {},
  preferences: (v) => v ?? {},
  disable_ai: (v) => Boolean(v),
};

export function cleanSettings(updates) {
  return Object.fromEntries(
    Object.keys(CLEAN)
      .filter((key) => updates[key] !== undefined)
      .map((key) => [key, CLEAN[key](updates[key])])
  );
}

export async function updateAppSettings(updates) {
  const userId = await getRequiredUserId();
  const { data, error } = await supabase
    .from('app_settings')
    .upsert({ id: userId, owner_id: userId, ...cleanSettings(updates), updated_at: new Date().toISOString() }, { onConflict: 'id' })
    .select()
    .single();
  if (error) {
    console.error('Unable to update app settings:', error);
    throw new Error('บันทึกการตั้งค่าไม่ได้: ' + error.message);
  }
  return { ...DEFAULTS, ...data };
}

/** Company details for a quotation: your own, or the admin's when yours are empty and you have full access. */
export async function fetchTeamCompany() {
  const { data, error } = await supabase.rpc('team_company');
  if (error) {
    console.error('Unable to load the team company:', error);
    return null;
  }
  return data;
}
