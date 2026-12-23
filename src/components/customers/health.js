// Only accounts that need attention get a colour
const HEALTH = {
  healthy: { label: 'ดี', text: 'text-ink-2', bar: 'bg-brand' },
  growth: { label: 'กำลังโต', text: 'text-ink-2', bar: 'bg-brand' },
  watch: { label: 'ควรติดตาม', text: 'text-warn', bar: 'bg-warn-fill' },
  at_risk: { label: 'เสี่ยงหลุด', text: 'text-bad', bar: 'bg-bad-fill' },
};
export const healthOf = (customer) => HEALTH[customer.health?.status] || HEALTH.healthy;
export const lifetimeValue = (customer) => customer.dealStats.wonValue + (customer.dealStats.activeValue || 0);
