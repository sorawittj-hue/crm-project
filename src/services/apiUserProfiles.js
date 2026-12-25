import { supabase } from '../utils/supabase';

export async function fetchMyProfile() {
  try {
    const { data: { session }, error: sessionError } = await supabase.auth.getSession();
    if (sessionError) {
      console.error('Failed to get auth session for profile fetch:', sessionError);
      return null;
    }
    if (!session?.user?.id) return null;

    const userId = session.user.id;
    const { data, error } = await supabase
      .from('user_profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    if (error) {
      console.error('Error fetching user profile from database:', error);
      return null;
    }

    if (!data) return null;
    const fullName = session.user.user_metadata?.full_name || session.user.email?.split('@')[0] || 'User';

    // Session Syncing: Sync names/emails if they changed in Auth metadata
    if (data.email !== session.user.email || (fullName && data.full_name !== fullName)) {
      try {
        const { data: updatedData, error: syncError } = await supabase
          .from('user_profiles')
          .update({
            email: session.user.email,
            full_name: fullName,
          })
          .eq('id', userId)
          .select()
          .single();
        if (!syncError && updatedData) return updatedData;
      } catch (syncErr) {
        console.error('Failed to sync Auth metadata user profile:', syncErr);
      }
    }

    return data;
  } catch (err) {
    console.error('Unexpected error in fetchMyProfile:', err);
    return null;
  }
}

export async function fetchAllProfiles() {
  const { data, error } = await supabase
    .from('user_profiles')
    .select('*')
    .order('created_at', { ascending: true });
  if (error) throw new Error('โหลดรายชื่อผู้ใช้ไม่ได้');
  return data || [];
}

export async function updateProfileRole(id, role) {
  const { data, error } = await supabase
    .from('user_profiles')
    .update({ role })
    .eq('id', id)
    .select();
  if (error) throw new Error('เปลี่ยนบทบาทไม่ได้');
  return data?.[0];
}

export async function updateMyPersonalTarget(userId, personalTarget) {
  const { data, error } = await supabase
    .from('user_profiles')
    .update({ personal_target: Number(personalTarget) || 0 })
    .eq('id', userId)
    .select();
  if (error) throw new Error('บันทึกเป้าส่วนตัวไม่ได้');
  return data?.[0];
}

export async function touchLastSeen(userId) {
  await supabase
    .from('user_profiles')
    .update({ last_seen_at: new Date().toISOString() })
    .eq('id', userId);
}

export async function updateProfileSubscription(id, planType, trialEndsAt) {
  const updates = {};
  if (planType !== undefined) updates.plan_type = planType;
  if (trialEndsAt !== undefined) updates.trial_ends_at = trialEndsAt;

  const { data, error } = await supabase
    .from('user_profiles')
    .update(updates)
    .eq('id', id)
    .select();
  if (error) throw new Error('เปลี่ยนสิทธิ์ใช้งานไม่ได้: ' + error.message);
  return data?.[0];
}

// ---- Admin only: the database checks who is asking ------------------------------

const call = async (name, args, action) => {
  const { data, error } = await supabase.rpc(name, args);
  if (error) {
    console.error(`${name} failed:`, error);
    throw new Error(`${action}: ${error.message}`);
  }
  return data;
};

/** One row per person: their deals, sales and what is overdue. */
export const fetchTeamOverview = () => call('team_overview', undefined, 'โหลดภาพรวมทีมไม่ได้');

export async function fetchApprovedEmails() {
  const { data, error } = await supabase.from('approved_emails').select('*').order('created_at', { ascending: false });
  if (error) throw new Error('โหลดรายชื่ออีเมลที่อนุมัติไม่ได้');
  return data;
}

export const approveMembers = (emails) => call('approve_members', { emails }, 'อนุมัติไม่ได้');

export async function removeApprovedEmail(email) {
  const { error } = await supabase.from('approved_emails').delete().eq('email', email);
  if (error) throw new Error('ลบอีเมลไม่ได้: ' + error.message);
}

/** Signs a new person up with a first password. They choose their own the first time they sign in. */
export async function createMember({ email, fullName, password, planType, trialDays }) {
  const { createClient } = await import('@supabase/supabase-js');
  // A separate client, so signing the new person up does not sign the admin out
  const client = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'nova-add-user' },
  });
  const { data, error } = await client.auth.signUp({ email, password, options: { data: { full_name: fullName } } });
  if (error) throw error;
  // Supabase answers with an empty identity list when the email is already registered
  if (!data?.user?.id || data.user.identities?.length === 0) throw new Error('already registered');
  await call('admin_finish_new_user', {
    target: data.user.id,
    new_plan: planType,
    trial_until: planType === 'trial' ? new Date(Date.now() + (Number(trialDays) || 3) * 86400000).toISOString() : null,
  }, 'ตั้งสิทธิ์ใช้งานไม่ได้');
}

export const setMemberPassword = (id, password) => call('admin_set_password', { target: id, new_password: password }, 'ตั้งรหัสผ่านไม่ได้');

/** Moves customers, deals and activities. Returns how many deals moved. */
export const transferMemberData = (from, to) => call('admin_transfer_data', { from_user: from, to_user: to }, 'โอนข้อมูลไม่ได้');

/** Removes the sign-in and everything the person still owns. */
export const deleteMember = (id) => call('admin_delete_user', { target: id }, 'ลบผู้ใช้ไม่ได้');

export async function countMemberData(id) {
  const count = async (table) => {
    const { count: n, error } = await supabase.from(table).select('id', { count: 'exact', head: true }).eq('owner_id', id).is('deleted_at', null);
    if (error) throw new Error('นับข้อมูลไม่ได้');
    return n || 0;
  };
  const [deals, customers] = await Promise.all([count('deals'), count('customers')]);
  return { deals, customers };
}
