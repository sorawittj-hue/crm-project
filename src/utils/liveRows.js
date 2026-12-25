const VERSION_KEYS = ['id', 'updated_at', 'last_activity', 'completed_at', 'scheduled_at', 'title', 'description'];

/** Same version of the same row: nothing to update on screen. */
export const sameRow = (a, b) => Boolean(a && b) && VERSION_KEYS.every((key) => (a[key] ?? null) === (b[key] ?? null));

/** One database change applied to a list. Returns the same list when nothing changes. */
export function applyRowChange(rows, { eventType, new: row, old }) {
  const gone = eventType === 'DELETE' ? old?.id : row?.deleted_at ? row.id : null;
  if (gone) return rows.some((r) => r.id === gone) ? rows.filter((r) => r.id !== gone) : rows;
  if (!row?.id) return rows;
  const current = rows.find((r) => r.id === row.id);
  if (!current) return [row, ...rows];
  if (sameRow(current, row)) return rows;
  return rows.map((r) => (r.id === row.id ? { ...r, ...row } : r));
}
