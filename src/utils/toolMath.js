/**
 * UPS sizing.
 * VA: load ÷ power factor, plus 25% headroom.
 * Battery: energy needed ÷ (battery-bank voltage × 90% inverter efficiency).
 * 12V batteries in series add up voltage, not capacity, so each one needs the full Ah.
 */
export function sizeUps({ watts, minutes, powerFactor = 0.9, voltage = 12 }) {
  if (!(watts > 0) || !(minutes > 0) || !(powerFactor > 0) || !(voltage > 0)) return null;
  const baseVA = watts / powerFactor;
  return {
    baseVA: Math.ceil(baseVA),
    va: Math.ceil(baseVA * 1.25),
    ah: Math.ceil((watts * (minutes / 60)) / (voltage * 0.9)),
    batteries: Math.ceil(voltage / 12),
  };
}

export const RAID_LEVELS = [
  { id: '0', title: 'RAID 0', minDrives: 2, summary: 'เร็วที่สุด แต่เสียลูกเดียวข้อมูลหายหมด', read: 'เร็ว', write: 'เร็ว' },
  { id: '1', title: 'RAID 1', minDrives: 2, summary: 'ทุกลูกเก็บข้อมูลเหมือนกัน', read: 'เร็ว', write: 'ปกติ' },
  { id: '5', title: 'RAID 5', minDrives: 3, summary: 'คุ้มพื้นที่ เสียได้ 1 ลูก', read: 'เร็ว', write: 'ปกติ' },
  { id: '6', title: 'RAID 6', minDrives: 4, summary: 'เสียได้ 2 ลูกพร้อมกัน เหมาะกับดิสก์ใหญ่', read: 'เร็ว', write: 'ช้ากว่า RAID 5' },
  { id: '10', title: 'RAID 10', minDrives: 4, even: true, summary: 'เร็วและทน เหมาะกับฐานข้อมูล', read: 'เร็วมาก', write: 'เร็ว' },
];

/** One RAID level for a set of equal drives, or `{ problem }` when it can't be built. */
export function sizeRaid(levelId, drives, capacity) {
  const level = RAID_LEVELS.find((l) => l.id === levelId);
  if (!(drives >= level.minDrives)) return { problem: `ต้องมีอย่างน้อย ${level.minDrives} ลูก` };
  if (level.even && drives % 2) return { problem: 'ต้องเป็นจำนวนคู่' };
  if (!(capacity > 0)) return { problem: 'ใส่ความจุต่อลูก' };
  const dataDrives = { 0: drives, 1: 1, 5: drives - 1, 6: drives - 2, 10: drives / 2 }[levelId];
  return {
    usable: dataDrives * capacity,
    raw: drives * capacity,
    efficiency: Math.round((dataDrives / drives) * 1000) / 10,
    // Losses it survives whichever drives fail; RAID 10 can survive more if they fall in different pairs
    survives: { 0: 0, 1: drives - 1, 5: 1, 6: 2, 10: 1 }[levelId],
    survivesUpTo: levelId === '10' ? drives / 2 : null,
  };
}

/** Profit on one deal. */
export function dealProfit({ value, cost, probability, months }) {
  const profit = value - cost;
  const chance = Math.min(100, Math.max(0, probability)) / 100;
  return {
    profit,
    margin: value > 0 ? (profit / value) * 100 : null,
    roi: cost > 0 ? (profit / cost) * 100 : null,
    expectedRevenue: value * chance,
    expectedProfit: profit * chance,
    monthly: value / Math.max(1, months || 1),
  };
}

/** Price that leaves the wanted margin after cost. */
export const priceForMargin = (cost, margin) => (cost > 0 && margin < 100 ? cost / (1 - margin / 100) : null);
