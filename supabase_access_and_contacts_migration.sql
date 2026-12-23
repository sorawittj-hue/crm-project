-- =========================================================================
-- NOVA CRM: plan columns, tighter read access, customer contacts
-- Safe to run more than once. Changes no existing rows.
-- =========================================================================

-- 1. Plan columns. The trigger verify_user_profile_integrity() compares them, so
--    without them every profile update by a non-admin failed (name, personal
--    target, last seen) and an admin could not open a member's plan.
ALTER TABLE public.user_profiles
  ADD COLUMN IF NOT EXISTS plan_type text,
  ADD COLUMN IF NOT EXISTS trial_ends_at timestamptz;

-- 2. A user may create their own missing profile, but only as a member on trial.
--    Before this, the row could be inserted with role = 'admin'.
DROP POLICY IF EXISTS "insert own" ON public.user_profiles;
CREATE POLICY "insert own" ON public.user_profiles
  FOR INSERT TO authenticated
  WITH CHECK (
    id = auth.uid()::text
    AND role = 'member'
    AND coalesce(plan_type, 'trial') IN ('trial', 'free')
    AND (trial_ends_at IS NULL OR trial_ends_at <= now() + interval '4 days')
    AND created_at <= now() + interval '1 day'
  );

-- 3. These rows were readable by anyone holding the public key, signed in or not.
--    app_settings holds integration tokens. Owner and admin policies stay.
DROP POLICY IF EXISTS "app_settings_read_all" ON public.app_settings;
DROP POLICY IF EXISTS "settings_read_all" ON public.settings;
DROP POLICY IF EXISTS "team_read_all" ON public.team_members;

-- 4. Contacts per customer: [{ id, name, role, phone, email, primary }]
ALTER TABLE public.customers
  ADD COLUMN IF NOT EXISTS contacts jsonb NOT NULL DEFAULT '[]'::jsonb;
