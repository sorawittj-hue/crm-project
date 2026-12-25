// What to be reminded about, and how. Kept in the browser for speed and in the account so it follows the person.
export const NOTIFICATION_STORAGE_KEY = 'crm.notificationSettings.v1';

export const NOTIFICATION_CATEGORIES = [
  ['deal_closing_overdue', 'ดีลเลยวันปิด', 'วันปิดที่ตั้งไว้ผ่านไปแล้ว'],
  ['follow_up_overdue', 'งานติดตามครบกำหนด', 'ถึงวันนัดหรือเลยกำหนดแล้ว'],
  ['deal_at_risk', 'ดีลสำคัญที่เงียบไป', 'ดีลใกล้ปิดที่ไม่มีความเคลื่อนไหว'],
  ['deal_closing_soon', 'ดีลใกล้ถึงวันปิด', 'เตือนล่วงหน้า 3–7 วัน'],
  ['monthly_goal_at_risk', 'ยอดเดือนนี้อาจไม่ถึงเป้า', null],
  ['deal_stale', 'ดีลขั้นต้นที่เงียบไป', 'นานเกินจำนวนวันด้านล่าง'],
];

const DEFAULTS = {
  soundEnabled: true,
  desktopEnabled: false,
  enabledCategories: Object.fromEntries(NOTIFICATION_CATEGORIES.map(([id]) => [id, true])),
  staleDaysThreshold: 3,
};

export function loadNotificationSettings(storage = globalThis.localStorage) {
  try {
    const stored = JSON.parse(storage?.getItem(NOTIFICATION_STORAGE_KEY) || '{}');
    return { ...DEFAULTS, ...stored, enabledCategories: { ...DEFAULTS.enabledCategories, ...stored?.enabledCategories } };
  } catch {
    return DEFAULTS;
  }
}
