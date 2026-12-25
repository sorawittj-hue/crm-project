const DAY = 86_400_000;

/** One person's numbers from the database, as numbers, plus what a team lead should look at. */
export function summarizeMember(row, now = new Date()) {
  const n = (key) => Number(row[key]) || 0;
  const target = n('personal_target');
  const won = n('won_value');
  const closed = n('won_total') + n('lost_total');
  const seenDays = row.last_seen_at ? Math.floor((now - new Date(row.last_seen_at)) / DAY) : null;
  const flags = [];
  if (n('overdue_count')) flags.push({ tone: 'bad', text: `เลยวันปิด ${n('overdue_count')} ดีล` });
  if (n('late_tasks')) flags.push({ tone: 'warn', text: `งานเลยกำหนด ${n('late_tasks')}` });
  if (n('quiet_count')) flags.push({ tone: 'warn', text: `เงียบเกิน 14 วัน ${n('quiet_count')} ดีล` });
  if (seenDays === null) flags.push({ text: 'ยังไม่เคยเข้าใช้' });
  else if (seenDays >= 7) flags.push({ text: `ไม่ได้เข้าใช้ ${seenDays} วัน` });
  return {
    id: row.id,
    name: row.full_name || row.email || 'ไม่มีชื่อ',
    email: row.email,
    role: row.role,
    target,
    won,
    wonCount: n('won_count'),
    wonLastMonth: n('won_last_month'),
    percent: target > 0 ? Math.round((won / target) * 100) : null,
    winRate: closed ? Math.round((n('won_total') / closed) * 100) : null,
    openCount: n('open_count'),
    openValue: n('open_value'),
    overdue: n('overdue_count'),
    weekActivities: n('week_activities'),
    seenDays,
    flags,
  };
}

/** Team totals. The target counts only people who set one, compared with the sales of those people. */
export function summarizeTeam(members) {
  const sum = (list, key) => list.reduce((total, m) => total + m[key], 0);
  const withTarget = members.filter((m) => m.target > 0);
  const target = sum(withTarget, 'target');
  return {
    won: sum(members, 'won'),
    wonCount: sum(members, 'wonCount'),
    wonLastMonth: sum(members, 'wonLastMonth'),
    openValue: sum(members, 'openValue'),
    openCount: sum(members, 'openCount'),
    overdue: sum(members, 'overdue'),
    target,
    percent: target > 0 ? Math.round((sum(withTarget, 'won') / target) * 100) : null,
    withoutTarget: members.length - withTarget.length,
  };
}
