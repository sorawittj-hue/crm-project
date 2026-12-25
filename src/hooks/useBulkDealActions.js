import { useCallback, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { updateDeal } from '../services/apiDeals';
import { addActivity } from '../services/apiActivities';
import { localActivities, localDeals } from '../lib/localDb';
import { useSubscription } from './useSubscription';
import { useToast } from '../components/ui/Toast';
import { runInBatches } from '../utils/runInBatches';
import { buildBulkDealChange, BULK_CLOSED_STAGES } from '../utils/bulkDealUpdates';

const ACTION_DONE_LABEL = {
  lost: 'ปิดเป็นปิดไม่ได้',
  reschedule: 'เลื่อนวันปิด',
  next_step: 'ตั้งขั้นตอนถัดไป',
};

/**
 * Apply one action to many deals: close as lost, move the close date, or set
 * a next step with a dated task. Runs a few deals at a time, shows one toast
 * at the end, and skips the per-stage automatic tasks that single moves create
 * (closing 200 stale deals should not create 200 review tasks).
 */
export function useBulkDealActions() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const { isGuestAccount } = useSubscription();
  const [progress, setProgress] = useState(null); // { done, total } while running

  const run = useCallback(async ({ deals = [], action, payload }) => {
    const targets = deals.filter((d) => d && !BULK_CLOSED_STAGES.includes(d.stage));
    if (!targets.length) return { succeeded: [], failed: [] };

    const nowIso = new Date().toISOString();
    const changes = new Map();
    setProgress({ done: 0, total: targets.length });

    const result = await runInBatches(
      targets,
      async (deal) => {
        const { updates, activity } = buildBulkDealChange(action, deal, payload, nowIso);
        if (isGuestAccount) {
          localDeals.update(deal.id, updates);
          if (activity) localActivities.add(activity);
        } else {
          await updateDeal({ id: deal.id, ...updates });
          if (activity) await addActivity(activity);
        }
        changes.set(deal.id, updates);
      },
      { size: 6, onProgress: (done, total) => setProgress({ done, total }) },
    );

    if (changes.size) {
      queryClient.setQueriesData({ queryKey: ['deals'] }, (old) =>
        Array.isArray(old)
          ? old.map((d) => (changes.has(d.id) ? { ...d, ...changes.get(d.id) } : d))
          : old,
      );
      queryClient.invalidateQueries({ queryKey: ['deals'] });
      queryClient.invalidateQueries({ queryKey: ['activities'] });
    }

    setProgress(null);

    const label = ACTION_DONE_LABEL[action] || 'อัปเดต';
    if (result.failed.length === 0) {
      toast.success(`${label}แล้ว ${result.succeeded.length} ดีล`);
    } else {
      console.error('Bulk deal action failed for some deals', result.failed);
      toast.error(`${label}ได้ ${result.succeeded.length} ดีล ไม่สำเร็จ ${result.failed.length} ดีล ลองใหม่อีกครั้ง`);
    }
    return result;
  }, [isGuestAccount, queryClient, toast]);

  return { run, progress, isRunning: progress !== null };
}
