/**
 * Fields to save when a deal is closed as won or lost. For a won deal, `value` is what it really sold for
 * and `waiting` says that the amount still has to be typed into the linked sales file.
 */
export function buildCloseUpdates(deal, targetStage, { reason, closeDate, lostReason, value, waiting = false }) {
  const isWon = targetStage === 'won';
  const closedAt = closeDate ? new Date(`${closeDate}T12:00:00`).toISOString() : new Date().toISOString();
  return {
    stage: targetStage,
    last_activity: new Date().toISOString(),
    actual_close_date: closedAt,
    // Reports group by the category; the written note stays in metadata
    lost_reason: isWon ? null : lostReason || reason,
    won_reason: (isWon && reason) || null,
    sheet_pending: isWon && waiting,
    ...(isWon && value !== undefined && { value }),
    metadata: {
      ...(deal.metadata || {}),
      ...(reason && { close_reason: reason, ...(isWon && { win_reason: reason }) }),
      closed_at: closedAt,
    },
  };
}
