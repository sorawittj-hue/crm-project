const TRIAL_MS = 3 * 86400000;

/** What a user can do right now, from their profile row. */
export function accountStatus(profile, now = new Date()) {
  if (profile.plan_type === 'suspended') return { id: 'suspended', label: 'ระงับอยู่', tone: 'bad' };
  if (profile.role === 'admin') return { id: 'pro', label: 'ผู้ดูแล', tone: 'brand' };
  if (profile.plan_type === 'pro') return { id: 'pro', label: 'ใช้งานเต็ม', tone: 'good' };
  const endsAt = trialEnd(profile);
  if (endsAt > now) {
    const days = Math.ceil((endsAt - now) / 86400000);
    return { id: 'trial', label: `ทดลองใช้ เหลือ ${days} วัน`, tone: 'warn', endsAt };
  }
  return { id: 'expired', label: 'หมดช่วงทดลอง', tone: 'bad', endsAt };
}

export function trialEnd(profile) {
  if (profile.trial_ends_at) return new Date(profile.trial_ends_at);
  return new Date(new Date(profile.created_at || 0).getTime() + TRIAL_MS);
}

/** More trial days start from today when it already ran out. */
export function extendTrial(profile, days, now = new Date()) {
  const from = Math.max(now.getTime(), trialEnd(profile).getTime());
  return new Date(from + days * 86400000).toISOString();
}
