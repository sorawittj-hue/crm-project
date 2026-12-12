// Automatic follow-up tasks created when a deal changes stage.
// Each one can be switched off in Settings > Pipeline. Defaults keep the
// old behaviour (all on). Stored per browser, like notification settings.

export const AUTO_TASK_STORAGE_KEY = 'crm.autoTaskSettings.v1';

export const AUTO_TASK_RULES = {
  proposal: {
    label: 'ย้ายเป็นเสนอราคา',
    title: '📝 ส่งและติดตามใบเสนอราคา',
    description: "ระบบอัตโนมัติ: ดีลย้ายสู่ขั้นตอน 'เสนอราคา' กรุณาจัดส่งเอกสารใบเสนอราคาให้ครบถ้วน และโทรติดตามสอบถามผลภายใน 3 วัน",
    daysAhead: 3,
  },
  negotiation: {
    label: 'ย้ายเป็นกำลังปิด',
    title: '🤝 เจรจาปิดสัญญา / ติดตาม PO',
    description: "ระบบอัตโนมัติ: ดีลย้ายสู่ขั้นตอน 'กำลังปิด' กรุณาติดตามสัญญาหรือใบสั่งซื้อ (PO) และยืนยันข้อตกลงกับผู้มีอำนาจตัดสินใจ",
    daysAhead: 3,
  },
  won: {
    label: 'ปิดดีลได้ (won)',
    title: '⚙️ ดำเนินการออกใบแจ้งหนี้ (Invoice) & ส่งมอบงาน',
    description: 'ระบบอัตโนมัติ: ดีลสำเร็จแล้ว! กรุณาออก Invoice และประสานงานทีมส่งมอบสินค้า/บริการตามข้อตกลง',
    daysAhead: 1,
  },
  lost: {
    label: 'เสียดีล (lost)',
    title: '📊 วิเคราะห์สาเหตุและทบทวนใน 3 เดือน',
    description: 'ระบบอัตโนมัติ: ดีลปิดไม่ได้ (Lost) บันทึกสาเหตุและตั้งเตือนเพื่อตรวจสอบโอกาสติดต่อใหม่อีกครั้งใน 3-6 เดือน',
    daysAhead: 90,
  },
};

export const DEFAULT_AUTO_TASK_SETTINGS = Object.fromEntries(
  Object.keys(AUTO_TASK_RULES).map((stage) => [stage, true]),
);

export function loadAutoTaskSettings(storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem(AUTO_TASK_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_AUTO_TASK_SETTINGS };
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_AUTO_TASK_SETTINGS, ...(parsed && typeof parsed === 'object' ? parsed : {}) };
  } catch {
    return { ...DEFAULT_AUTO_TASK_SETTINGS };
  }
}

export function saveAutoTaskSettings(settings, storage = globalThis.localStorage) {
  try {
    storage?.setItem(AUTO_TASK_STORAGE_KEY, JSON.stringify(settings));
  } catch (e) {
    console.error('Failed to save auto task settings:', e);
  }
}

/**
 * The task to create when a deal moves into `stage`, or null when there is
 * no rule for that stage or the user switched it off.
 */
export function buildAutoTaskForStage(dealId, stage, settings, now = new Date()) {
  const rule = AUTO_TASK_RULES[stage];
  if (!rule || settings?.[stage] === false) return null;
  const scheduledAt = new Date(now);
  scheduledAt.setDate(scheduledAt.getDate() + rule.daysAhead);
  scheduledAt.setHours(9, 0, 0, 0);
  return {
    deal_id: dealId,
    type: 'task',
    title: rule.title,
    description: rule.description,
    scheduled_at: scheduledAt.toISOString(),
  };
}
