import { supabase } from '../utils/supabase';
import {
  DEFAULT_MONTHLY_TARGET,
  DEFAULT_MEMBER_TARGET,
  addOwnerIdIfSupported,
  getRequiredUserId,
  isMissingColumnError,
  removeMissingColumn,
} from './sessionScope';

const DEFAULTS = {
  monthly_target: DEFAULT_MONTHLY_TARGET,
  leader_target: 7000000,
  member_target: DEFAULT_MEMBER_TARGET,
  company_name: '',
  company_industry: '',
  currency: 'THB',
  fiscal_month_start: 1,
  timezone: 'Asia/Bangkok',
  integrations: {},
  disable_ai: false,
};

function toSettingsPayload(payload) {
  return Object.fromEntries(
    Object.entries(payload).filter(([, value]) => value !== undefined)
  );
}

async function safeUpsertSettings(initialPayload) {
  let payload = toSettingsPayload(initialPayload);

  for (let attempt = 0; attempt < 8; attempt += 1) {
    const { data, error } = await supabase
      .from('app_settings')
      .upsert(payload, { onConflict: 'id' })
      .select()
      .single();

    if (!error) return data;

    if (!isMissingColumnError(error)) {
      console.error('Unable to update app settings:', error);
      throw new Error('บันทึกการตั้งค่าไม่ได้: ' + error.message);
    }

    const nextPayload = removeMissingColumn(payload, error);
    if (nextPayload === payload) {
      return { ...DEFAULTS, ...payload };
    }

    payload = nextPayload;
  }

  return { ...DEFAULTS, ...payload };
}

export async function fetchAppSettings() {
  const userId = await getRequiredUserId();
  const { data, error } = await supabase
    .from('app_settings')
    .select('*')
    .eq('id', userId)
    .maybeSingle();

  if (error) {
    if (isMissingColumnError(error)) {
      const { data: legacyData, error: legacyError } = await supabase
        .from('app_settings')
        .select('*')
        .eq('id', 'global')
        .maybeSingle();

      if (legacyError) {
        return { id: 'global', ...DEFAULTS };
      }

      return { id: 'global', ...DEFAULTS, ...legacyData };
    }

    console.error('Unable to load app settings:', error);
    throw new Error('โหลดการตั้งค่าไม่ได้');
  }

  if (!data) {
    const created = await safeUpsertSettings(
      addOwnerIdIfSupported('app_settings', { id: userId, ...DEFAULTS, owner_id: userId }, userId)
    );
    return { ...DEFAULTS, ...created };
  }

  return { ...DEFAULTS, ...data };
}

// How each setting is cleaned before saving. Only the ones in `updates` are written,
// so saving one section never resets another.
const CLEAN = {
  monthly_target: (v) => Number(v) || DEFAULT_MONTHLY_TARGET,
  leader_target: (v) => Number(v) || 0,
  member_target: (v) => Number(v) || DEFAULT_MEMBER_TARGET,
  company_name: (v) => v ?? '',
  company_industry: (v) => v ?? '',
  currency: (v) => v || 'THB',
  fiscal_month_start: (v) => Number(v) || 1,
  timezone: (v) => v || 'Asia/Bangkok',
  integrations: (v) => v ?? {},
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
  const payload = {
    id: userId,
    owner_id: userId,
    ...cleanSettings(updates),
    updated_at: new Date().toISOString(),
  };

  const data = await safeUpsertSettings(addOwnerIdIfSupported('app_settings', payload, userId));
  return { ...DEFAULTS, ...data };
}
