// Pure builders for bulk deal actions, kept separate so they can be tested.

import { buildCloseUpdates } from './closeDeal';
import { toISODate, toLocalDay } from './workQueue';

export const BULK_CLOSED_STAGES = ['won', 'lost'];

export function toLocalMorningISO(dateStr) {
  // "YYYY-MM-DD" -> that day at 09:00 local time
  const [y, m, d] = String(dateStr).split('-').map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d, 9, 0, 0, 0).toISOString();
}

/** The day a deal gets when it is closed as won in bulk: the chosen day, else its own planned day, never later than today. */
export const bulkCloseDay = (deal, date, now = new Date()) =>
  [date || (deal.expected_close_date ? toISODate(toLocalDay(deal.expected_close_date)) : toISODate(now)), toISODate(now)].sort()[0];

/**
 * @param {'won'|'lost'|'reschedule'|'next_step'} action
 * @param {object} deal
 * @param {object} payload
 * @param {string} nowIso
 * @returns {{ updates: object, activity: object|null }}
 */
export function buildBulkDealChange(action, deal, payload, nowIso = new Date().toISOString()) {
  if (action === 'won') {
    const closeDate = bulkCloseDay(deal, payload.date, new Date(nowIso));
    return { updates: { ...buildCloseUpdates(deal, 'won', { closeDate, waiting: payload.waiting }), probability: 100 }, activity: null };
  }

  if (action === 'lost') {
    const note = String(payload.note || '').trim();
    return {
      updates: {
        stage: 'lost',
        probability: 0,
        lost_reason: payload.lostReason,
        actual_close_date: nowIso,
        last_activity: nowIso,
        metadata: {
          ...(deal.metadata || {}),
          close_reason: note || payload.lostReason,
          closed_at: nowIso,
          closed_in_bulk: true,
        },
      },
      activity: null,
    };
  }

  if (action === 'reschedule') {
    return { updates: { expected_close_date: payload.date }, activity: null };
  }

  if (action === 'next_step') {
    const text = String(payload.text || '').trim();
    return {
      updates: { next_step: text, last_activity: nowIso },
      activity: {
        deal_id: deal.id,
        type: 'task',
        title: text,
        description: 'ขั้นตอนถัดไป (ตั้งพร้อมกันหลายดีล)',
        scheduled_at: toLocalMorningISO(payload.date),
      },
    };
  }

  throw new Error(`Unknown bulk action: ${action}`);
}

/** The fields a bulk change overwrote, as they were before it. */
export const beforeChange = (deal, updates) => Object.fromEntries(Object.keys(updates).map((key) => [key, deal[key] ?? null]));

export function isBulkPayloadValid(action, payload = {}) {
  if (action === 'won') return payload.date === null || !!toLocalMorningISO(payload.date);
  if (action === 'lost') return !!payload.lostReason;
  if (action === 'reschedule') return !!toLocalMorningISO(payload.date);
  if (action === 'next_step') return String(payload.text || '').trim().length > 0 && !!toLocalMorningISO(payload.date);
  return false;
}
