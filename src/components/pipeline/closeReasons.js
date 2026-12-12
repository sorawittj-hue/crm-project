// Shared win/loss wording, used by the single close dialog and bulk close.

export const LOSS_PRESETS = [
  'งบประมาณไม่พอ',
  'เลือกเจ้าอื่น / คู่แข่งราคาถูกกว่า',
  'ยกเลิก/เลื่อนโปรเจกต์',
  'ติดต่อไม่ได้ / ไม่มีการตอบรับ',
  'ข้อกำหนดเงื่อนไขไม่ตรงกัน',
];

export const LOST_REASON_OPTIONS = [
  { value: 'ราคา', label: 'ราคา (Price)' },
  { value: 'คู่แข่ง', label: 'คู่แข่ง (Competitor)' },
  { value: 'timing', label: 'Timing' },
  { value: 'cancelled', label: 'ยกเลิก/เลื่อน (Cancelled)' },
  { value: 'no_response', label: 'ติดต่อไม่ได้ (No Response)' },
  { value: 'budget', label: 'งบประมาณ (Budget)' },
  { value: 'อื่นๆ', label: 'อื่นๆ (Other)' },
];
