import { useCallback } from 'react';
import { useDeals, useUpdateDeal } from './useDeals';
import { useAddActivity } from './useActivities';
import { useSubscription } from './useSubscription';
import { useAppStore } from '../store/useAppStore';
import { buildAutoTaskForStage, loadAutoTaskSettings } from '../utils/autoTaskSettings';
import { DEFAULT_STAGE_PROBABILITY } from '../utils/salesIntelligence';

/** Fields to save when a deal is closed as won or lost. */
export function buildCloseUpdates(deal, targetStage, { reason, closeDate, lostReason }) {
  const isWon = targetStage === 'won';
  const closedAt = closeDate ? new Date(`${closeDate}T12:00:00`).toISOString() : new Date().toISOString();
  return {
    stage: targetStage,
    last_activity: new Date().toISOString(),
    actual_close_date: closedAt,
    // Reports group by the category; the written note stays in metadata
    lost_reason: isWon ? null : lostReason || reason,
    won_reason: isWon ? reason : null,
    metadata: {
      ...(deal.metadata || {}),
      close_reason: reason,
      ...(isWon ? { win_reason: reason } : {}),
      closed_at: closedAt,
    },
  };
}

/**
 * One way to change a deal, whichever page the change comes from. A stage
 * change also sets the default probability and adds the automatic follow-up task.
 */
export function useDealWorkflow() {
  const { data: deals } = useDeals();
  const { mutateAsync: saveDeal } = useUpdateDeal();
  const { mutate: addActivity } = useAddActivity();
  const { shouldBlockBasic, isGuestAccount } = useSubscription();
  const { openPaywall } = useAppStore();

  /** Runs `action`, or opens the upgrade dialog when the plan does not allow edits. */
  const guard = useCallback(
    (action) => {
      if (!shouldBlockBasic) return action?.();
      openPaywall(isGuestAccount ? 'default' : 'trial_ended');
      return undefined;
    },
    [shouldBlockBasic, isGuestAccount, openPaywall],
  );

  const updateDeal = useCallback(
    (id, changes) =>
      guard(() => {
        const updates = { ...changes };
        const original = (deals || []).find((d) => d.id === id);
        const nextStage = updates.stage;
        if (original && nextStage && nextStage !== original.stage) {
          if (updates.probability === undefined && DEFAULT_STAGE_PROBABILITY[nextStage] !== undefined) {
            updates.probability = DEFAULT_STAGE_PROBABILITY[nextStage];
          }
          const autoTask = buildAutoTaskForStage(id, nextStage, loadAutoTaskSettings());
          if (autoTask) addActivity({ ...autoTask, silent: true });
        }
        return saveDeal({ id, ...updates });
      }),
    [guard, deals, addActivity, saveDeal],
  );

  return { updateDeal, guard };
}
