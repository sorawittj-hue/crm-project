import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { useAccessGuard } from '../../hooks/useAccessGuard';
import { useAuth } from '../../hooks/useAuth';
import { useSettings, useUpdateSettings } from '../../hooks/useSettings';
import { formatThaiDateTime } from '../../lib/formatters';
import { fetchDigestPreview, fetchDigestStatus } from '../../services/integrationService';
import { Button } from '../ui/Button';
import { useToast } from '../ui/Toast';
import { Row, Rows, Section, Switch } from './parts';

const HOURS = [5, 6, 7, 8, 9, 10, 11, 12];
const CHANNEL_IDS = ['line_oa', 'telegram', 'webhook'];

/** The summary sent every morning to the connected services. Off until the person turns it on. */
export function DigestSection() {
  const { user } = useAuth();
  const { data: settings } = useSettings();
  const update = useUpdateSettings();
  const { guard } = useAccessGuard();
  const { error } = useToast();
  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(false);
  const { data: status } = useQuery({ queryKey: ['digest_status', user?.id], queryFn: fetchDigestStatus, enabled: Boolean(user?.id) });

  const saved = settings?.integrations || {};
  const digest = { enabled: false, hour: 8, ...saved.digest };
  const connected = CHANNEL_IDS.some((id) => saved[id]?.enabled);
  const save = (changes) => guard(() => update.mutate({ integrations: { ...saved, digest: { ...digest, ...changes, url: window.location.origin } } }));

  const toggle = (on) => {
    if (on && !connected) return error('เชื่อมต่อ LINE, Telegram หรือ Webhook ด้านบนก่อน');
    return save({ enabled: on });
  };
  const show = async () => {
    setLoading(true);
    try {
      setPreview(await fetchDigestPreview());
    } catch (err) {
      error(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Section title="สรุปทุกเช้า" note="นัดวันนี้ ดีลที่เลยหรือใกล้วันปิด และยอดเดือนนี้เทียบเป้า ส่งให้แม้ไม่ได้เปิดแอป">
      <Rows>
        <Row label="ส่งสรุปทุกเช้า" note={!connected ? 'ต้องเปิดการเชื่อมต่ออย่างน้อยหนึ่งช่องทางก่อน' : status ? `ล่าสุด ${formatThaiDateTime(status.sent_at)}${status.failed ? ' ปลายทางไม่รับข้อความ ลองกดทดสอบด้านบน' : ''}` : undefined}>
          <Switch label="ส่งสรุปทุกเช้า" checked={digest.enabled && connected} onChange={toggle} />
        </Row>
        <Row label="เวลา">
          <select aria-label="เวลาที่ส่ง" className="field h-9 w-auto" value={digest.hour} onChange={(e) => save({ hour: Number(e.target.value) })}>
            {HOURS.map((hour) => <option key={hour} value={hour}>{String(hour).padStart(2, '0')}:00 น.</option>)}
          </select>
        </Row>
        <Row label="ตัวอย่างของวันนี้">
          <Button variant="outline" size="sm" onClick={show} disabled={loading}>{loading && <Loader2 size={15} className="animate-spin" />} ดูตัวอย่าง</Button>
        </Row>
      </Rows>
      {preview && <pre className="mt-4 whitespace-pre-wrap rounded-xl bg-sunken p-4 font-sans text-sm leading-relaxed text-ink">{preview}</pre>}
    </Section>
  );
}
