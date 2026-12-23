import { useCallback } from 'react';
import { useAppStore } from '../store/useAppStore';
import { useSubscription } from './useSubscription';

/**
 * Runs an action only when the account may do it, otherwise opens the upgrade dialog.
 * `guard(action)` is for everyday edits, `premium(action)` for paid features.
 */
export function useAccessGuard() {
  const { shouldBlockBasic, canUsePremiumFeatures, isGuestAccount } = useSubscription();
  const openPaywall = useAppStore((s) => s.openPaywall);

  const check = useCallback(
    (allowed, reason, action) => {
      if (allowed) return action();
      openPaywall(isGuestAccount ? 'default' : reason);
      return undefined;
    },
    [openPaywall, isGuestAccount],
  );

  const guard = useCallback((action) => check(!shouldBlockBasic, 'trial_ended', action), [check, shouldBlockBasic]);
  const premium = useCallback((action) => check(canUsePremiumFeatures, 'premium_only', action), [check, canUsePremiumFeatures]);
  return { guard, premium };
}
