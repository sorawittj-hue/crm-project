// Pure builders for bulk deal actions, kept separate so they can be tested.

export const BULK_CLOSED_STAGES = ['won', 'lost'];

export function toLocalMorningISO(dateStr) {
  // "YYYY-MM-DD" -> that day at 09:00 local time
  const [y, m, d] = String(dateStr).split('-').map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d, 9, 0, 0, 0).toISOString();
}

/**
 * @param {'lost'|'reschedule'|'next_step'} action
 * @param {object} deal
 * @param {object} payload
 * @param {string} nowIso
 * @returns {{ updates: object, activity: object|null }}
 */
export function buildBulkDealChange(action, deal, payload, nowIso = new Date().toISOString()) {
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

export function isBulkPayloadValid(action, payload = {}) {
  if (action === 'lost') return !!payload.lostReason;
  if (action === 'reschedule') return !!toLocalMorningISO(payload.date);
  if (action === 'next_step') return String(payload.text || '').trim().length > 0 && !!toLocalMorningISO(payload.date);
  return false;
}
