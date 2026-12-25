/* global process */
import { createClient } from '@supabase/supabase-js';

const url = process.env.VITE_SUPABASE_URL;
const anonKey = process.env.VITE_SUPABASE_KEY || process.env.VITE_SUPABASE_ANON_KEY;

/** At most `max` calls a minute per person, counted on this server instance. */
export function limiter(max) {
  const calls = new Map();
  return (id, now = Date.now()) => {
    const recent = (calls.get(id) || []).filter((t) => now - t < 60_000);
    if (recent.length >= max) return true;
    calls.set(id, [...recent, now]);
    return false;
  };
}

/** The caller's profile and settings, read with their own sign-in. Answers the request itself and returns null when it may not go on. */
export async function authorize(req, res, isLimited) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return null;
  }
  const token = /^Bearer (.+)$/.exec(req.headers.authorization || '')?.[1];
  if (!token) {
    res.status(401).json({ error: 'กรุณาเข้าสู่ระบบก่อน' });
    return null;
  }
  const supabase = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user) {
    res.status(401).json({ error: 'กรุณาเข้าสู่ระบบใหม่' });
    return null;
  }
  if (isLimited(data.user.id)) {
    res.status(429).json({ error: 'ส่งคำขอถี่เกินไป รอสักครู่แล้วลองใหม่' });
    return null;
  }
  const [profile, settings] = await Promise.all([
    supabase.from('user_profiles').select('role, plan_type, trial_ends_at, created_at').eq('id', data.user.id).maybeSingle(),
    supabase.from('app_settings').select('integrations, disable_ai').eq('id', data.user.id).maybeSingle(),
  ]);
  if (profile.error || settings.error) {
    console.error('Account lookup failed:', profile.error?.message || settings.error?.message);
    res.status(500).json({ error: 'อ่านข้อมูลบัญชีไม่ได้ ลองใหม่อีกครั้ง' });
    return null;
  }
  if (!mayUse(profile.data)) {
    res.status(403).json({ error: 'หมดช่วงทดลองใช้แล้ว' });
    return null;
  }
  return { user: data.user, settings: settings.data || {} };
}

export function mayUse(profile, now = new Date()) {
  if (!profile || profile.plan_type === 'suspended') return false;
  if (profile.role === 'admin' || profile.plan_type === 'pro') return true;
  const ends = profile.trial_ends_at ? new Date(profile.trial_ends_at) : new Date(new Date(profile.created_at).getTime() + 3 * 86_400_000);
  return ends > now;
}
