import { useState } from 'react';
import { Play } from 'lucide-react';
import { useToast } from '../ui/Toast';
import { playChime } from '../../utils/chime';
import { Row, Rows, Section, Switch } from './parts';

const STORAGE_KEY = 'crm.notificationSettings.v1';
const CATEGORIES = [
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
  enabledCategories: Object.fromEntries(CATEGORIES.map(([id]) => [id, true])),
  staleDaysThreshold: 3,
};

function load() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    return { ...DEFAULTS, ...stored, enabledCategories: { ...DEFAULTS.enabledCategories, ...stored.enabledCategories } };
  } catch {
    return DEFAULTS;
  }
}

export function NotificationSection() {
  const { error } = useToast();
  const [settings, setSettings] = useState(load);
  const save = (changes) => {
    const next = { ...settings, ...changes };
    setSettings(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      error('บันทึกไม่ได้ เบราว์เซอร์ไม่อนุญาตให้เก็บข้อมูล');
    }
  };

  const toggleDesktop = async (on) => {
    if (!on) return save({ desktopEnabled: false });
    if (!('Notification' in window)) return error('เบราว์เซอร์นี้ไม่รองรับการแจ้งเตือน');
    const permission = Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission;
    if (permission !== 'granted') return error('เบราว์เซอร์บล็อกการแจ้งเตือนอยู่ เปิดสิทธิ์ในการตั้งค่าเว็บไซต์ก่อน');
    save({ desktopEnabled: true });
    return new Notification('Nova CRM', { body: 'เปิดการแจ้งเตือนแล้ว', icon: '/icon.svg' });
  };

  return (
    <div className="space-y-4">
      <Section title="ช่องทาง" note="การตั้งค่าในหน้านี้มีผลเฉพาะเบราว์เซอร์นี้">
        <Rows>
          <Row label="เสียง">
            <span className="flex items-center gap-2">
              <button type="button" className="icon-btn" aria-label="ลองฟังเสียง" onClick={playChime}><Play size={15} /></button>
              <Switch label="เสียงแจ้งเตือน" checked={settings.soundEnabled} onChange={(on) => { save({ soundEnabled: on }); if (on) playChime(); }} />
            </span>
          </Row>
          <Row label="แจ้งเตือนบนเครื่อง" note="ขึ้นแม้เปิดแท็บอื่นอยู่"><Switch label="แจ้งเตือนบนเครื่อง" checked={settings.desktopEnabled} onChange={toggleDesktop} /></Row>
        </Rows>
      </Section>
      <Section title="เตือนเรื่องอะไรบ้าง">
        <Rows>
          {CATEGORIES.map(([id, label, note]) => (
            <Row key={id} label={label} note={note}>
              <Switch label={label} checked={settings.enabledCategories[id]} onChange={(on) => save({ enabledCategories: { ...settings.enabledCategories, [id]: on } })} />
            </Row>
          ))}
          <Row label="ถือว่าเงียบเมื่อไม่มีความเคลื่อนไหว">
            <span className="flex items-center gap-2">
              <input
                type="number" min="1" max="90" aria-label="จำนวนวันที่ถือว่าเงียบ" className="field h-9 w-20 text-center"
                defaultValue={settings.staleDaysThreshold}
                onBlur={(e) => { const days = Math.max(1, Math.min(90, parseInt(e.target.value, 10) || 3)); e.target.value = days; save({ staleDaysThreshold: days }); }}
              />
              วัน
            </span>
          </Row>
        </Rows>
      </Section>
    </div>
  );
}
