import { useCallback, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { updateDeal } from '../services/apiDeals';
import { addActivity } from '../services/apiActivities';
import { localActivities, localDeals } from '../lib/localDb';
import { useSubscription } from './useSubscription';
import { useToast } from '../components/ui/Toast';
import { runInBatches } from '../utils/runInBatches';
import { beforeChange, buildBulkDealChange, BULK_CLOSED_STAGES } from '../utils/bulkDealUpdates';

const ACTION_DONE_LABEL = {
  won: 'บันทึกว่าปิดได้',
  lost: 'บันทึกว่าปิดไม่ได้',
  reschedule: 'เลื่อนวันปิด',
  next_step: 'ตั้งขั้นตอนถัดไป',
};

/**
 * Apply one action to many deals: close as won or lost, move the close date, or set
 * a next step with a dated task. Runs a few deals at a time, shows one toast
 * at the end, and skips the per-stage automatic tasks that single moves create
 * (closing 200 stale deals should not create 200 review tasks).
 */
export function useBulkDealActions() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const { isGuestAccount } = useSubscription();
  const [progress, setProgress] = useState(null); // { done, total } while running

  const save = useCallback(
    async (id, updates) => (isGuestAccount ? localDeals.update(id, updates) : updateDeal({ id, ...updates })),
    [isGuestAccount],
  );

  const undo = useCallback(async (deals, changes) => {
    const { failed } = await runInBatches(deals, (deal) => save(deal.id, beforeChange(deal, changes.get(deal.id))), { size: 6 });
    await queryClient.invalidateQueries({ queryKey: ['deals'] });
    if (failed.length) toast.error(`ย้อนกลับไม่สำเร็จ ${failed.length} ดีล`);
    else toast.success(`ย้อนกลับ ${deals.length} ดีลแล้ว`);
  }, [save, queryClient, toast]);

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
        await save(deal.id, updates);
        if (activity) await (isGuestAccount ? localActivities.add(activity) : addActivity(activity));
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
      // A next step also creates a task, so putting back only the deal would leave half of it
      const options = action === 'next_step' ? undefined : { duration: 12000, action: { label: 'เลิกทำ', onClick: () => undo(result.succeeded, changes) } };
      toast.success(`${label}แล้ว ${result.succeeded.length} ดีล`, options);
    } else {
      console.error('Bulk deal action failed for some deals', result.failed);
      toast.error(`${label}ได้ ${result.succeeded.length} ดีล ไม่สำเร็จ ${result.failed.length} ดีล ลองใหม่อีกครั้ง`);
    }
    return result;
  }, [isGuestAccount, queryClient, toast, save, undo]);

  return { run, progress, isRunning: progress !== null };
}
