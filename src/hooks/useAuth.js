import { useState, useEffect } from 'react';
import { supabase } from '../utils/supabase';
import { moveTrialToAccount } from '../lib/migration';
import { queryClient } from '../lib/queryClient';
import { touchLastSeen } from '../services/apiUserProfiles';

// One auth state for the whole app, so every component that uses the hook sees the same thing
let state = { user: null, session: null, loading: true, error: null, recovering: false };
const listeners = new Set();

const setAuth = (changes) => {
  const before = state.user?.id;
  state = { ...state, ...changes };
  // Nothing one person loaded may be shown to the next one on the same browser
  if (before && before !== state.user?.id) queryClient.clear();
  listeners.forEach((listener) => listener(state));
};
const setSession = (session, more = {}) => setAuth({ user: session?.user ?? null, session, loading: false, error: null, ...more });

// A link from an email that no longer works comes back with the reason in the address
const linkProblem = typeof window === 'undefined' ? null : new URLSearchParams(window.location.hash.slice(1)).get('error_code');
export const emailLinkFailed = Boolean(linkProblem);

const SEEN_EVERY = 5 * 60 * 1000;
let seenAt = 0;
const markSeen = (userId) => {
  if (!userId || Date.now() - seenAt < SEEN_EVERY) return;
  seenAt = Date.now();
  touchLastSeen(userId);
};

if (typeof window !== 'undefined') {
  supabase.auth.getSession().then(
    ({ data, error }) => {
      if (error) throw error;
      setSession(data.session);
      markSeen(data.session?.user?.id);
    },
  ).catch((err) => {
    console.error('Auth initialization error:', err);
    setAuth({ user: null, session: null, loading: false, error: err.message });
  });

  supabase.auth.onAuthStateChange((event, session) => {
    setSession(session, event === 'PASSWORD_RECOVERY' ? { recovering: true } : event === 'SIGNED_OUT' ? { recovering: false } : {});
    if (!session) return;
    // The client is still locked inside this callback, so call it again only afterwards
    setTimeout(() => {
      markSeen(session.user.id);
      // Opening the confirmation link signs in without the login form
      if (event === 'SIGNED_IN') moveTrialToAccount().then((moved) => moved && queryClient.invalidateQueries());
    });
  });
}

const attempt = async (work) => {
  try {
    const { data, error } = await work();
    if (error) throw error;
    return { data, error: null };
  } catch (error) {
    return { data: null, error };
  }
};

// `loading` in the auth state means "still finding out who is signed in". Forms keep their own busy
// state, because turning it on here would unmount the page the form is on.
const signIn = async (email, password) => {
  const result = await attempt(() => supabase.auth.signInWithPassword({ email: email.trim(), password }));
  if (!result.error) await moveTrialToAccount();
  return result;
};

const signUp = async (email, password, fullName) => {
  const result = await attempt(() => supabase.auth.signUp({
    email: email.trim(),
    password,
    options: { data: { full_name: fullName?.trim() || email.split('@')[0] }, emailRedirectTo: `${window.location.origin}/command` },
  }));
  // Without a session (email not confirmed yet) the trial data waits for the first sign-in
  if (result.data?.session) await moveTrialToAccount();
  return result;
};

/** This device only: other devices stay signed in. */
const signOut = async () => {
  const { error } = await attempt(() => supabase.auth.signOut({ scope: 'local' }));
  if (error) console.error('Sign-out failed:', error);
  else setSession(null, { recovering: false });
};

const sendResetLink = (email) => attempt(() => supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/reset-password` }));

const setNewPassword = async (password) => {
  const result = await attempt(() => supabase.auth.updateUser({ password, data: { temp_password: null } }));
  if (!result.error) setAuth({ user: result.data.user, recovering: false });
  return result;
};

const changePassword = async (current, next) => {
  const check = await attempt(() => supabase.auth.signInWithPassword({ email: state.user.email, password: current }));
  return check.error ? check : setNewPassword(next);
};

export function useAuth() {
  // Starts from the shared state, so the first paint is already right
  const [auth, setLocal] = useState(state);

  useEffect(() => {
    listeners.add(setLocal);
    setLocal(state); // It may have changed between the first render and now
    return () => listeners.delete(setLocal);
  }, []);

  return {
    ...auth,
    isAuthenticated: Boolean(auth.user),
    // Came from a reset link, or still uses the password an admin picked
    needsNewPassword: Boolean(auth.user) && (auth.recovering || Boolean(auth.user.user_metadata?.temp_password)),
    signIn,
    signUp,
    signOut,
    sendResetLink,
    setNewPassword,
    changePassword,
  };
}

export default useAuth;
