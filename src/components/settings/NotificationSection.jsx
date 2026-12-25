import { Play } from 'lucide-react';
import { useToast } from '../ui/Toast';
import { usePreference } from '../../hooks/usePreferences';
import { playChime } from '../../utils/chime';
import { loadNotificationSettings, NOTIFICATION_CATEGORIES } from '../../utils/notificationSettings';
import { Row, Rows, Section, Switch } from './parts';

export function NotificationSection() {
  const { error } = useToast();
  const [settings, store] = usePreference('notifications', loadNotificationSettings);
  const save = (changes) => store({ ...settings, ...changes });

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
      <Section title="ช่องทาง">
        <Rows>
          <Row label="เสียง">
            <span className="flex items-center gap-2">
              <button type="button" className="icon-btn" aria-label="ลองฟังเสียง" onClick={playChime}><Play size={15} /></button>
              <Switch label="เสียงแจ้งเตือน" checked={settings.soundEnabled} onChange={(on) => { save({ soundEnabled: on }); if (on) playChime(); }} />
            </span>
          </Row>
          <Row label="แจ้งเตือนบนเครื่อง" note="ขึ้นแม้เปิดแท็บอื่นอยู่ ต้องเปิดแยกในแต่ละเครื่อง"><Switch label="แจ้งเตือนบนเครื่อง" checked={settings.desktopEnabled} onChange={toggleDesktop} /></Row>
        </Rows>
      </Section>
      <Section title="เตือนเรื่องอะไรบ้าง">
        <Rows>
          {NOTIFICATION_CATEGORIES.map(([id, label, note]) => (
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
