import { useState } from 'react';
import { Copy, Mail, Phone } from 'lucide-react';
import { useAccessGuard } from '../../../hooks/useAccessGuard';
import { useAddActivity } from '../../../hooks/useActivities';
import { useEmailTemplates } from '../../../hooks/useEmailTemplates';
import { formatFullCurrency } from '../../../lib/formatters';
import { Button } from '../../ui/Button';
import { useToast } from '../../ui/Toast';

const LINK = 'inline-flex h-9 items-center gap-2 rounded-lg border border-line-strong px-3 text-[13px] font-medium text-ink hover:bg-sunken';

/** Call or email the contact. Both are logged on the deal. */
export default function ContactActions({ deal, onEdit }) {
  const { data: templates = [] } = useEmailTemplates();
  const addActivity = useAddActivity();
  const { guard } = useAccessGuard();
  const { success, error } = useToast();
  const [composing, setComposing] = useState(false);
  const [templateId, setTemplateId] = useState('');

  if (!deal.contact_phone && !deal.contact_email) {
    return (
      <p className="text-[13px] text-ink-3">
        ยังไม่มีเบอร์หรืออีเมลลูกค้า <button type="button" onClick={onEdit} className="font-medium text-brand hover:underline">เพิ่มข้อมูลติดต่อ</button>
      </p>
    );
  }

  const log = (type, title) => addActivity.mutate({ deal_id: deal.id, type, title, completed_at: new Date().toISOString(), silent: true });
  const template = templates.find((t) => t.id === templateId);
  const fill = (text = '') => text
    .replaceAll('{{name}}', deal.contact || 'ลูกค้า')
    .replaceAll('{{company}}', deal.company || '')
    .replaceAll('{{value}}', formatFullCurrency(deal.value));
  const subject = template ? fill(template.subject || deal.title) : deal.title || '';
  const body = template ? fill(template.body) : '';

  const copy = () => guard(async () => {
    try {
      await navigator.clipboard.writeText(body);
      success('คัดลอกแล้ว');
      log('email', `คัดลอกอีเมล: ${template.name}`);
    } catch {
      error('เบราว์เซอร์ไม่อนุญาตให้คัดลอก');
    }
  });
  const openMail = () => guard(() => {
    window.location.href = `mailto:${deal.contact_email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    log('email', `ส่งอีเมล: ${template?.name || subject}`);
  });

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {deal.contact_phone && (
          <a href={`tel:${deal.contact_phone}`} onClick={() => log('call', `โทรหา ${deal.contact || deal.contact_phone}`)} className={LINK}><Phone size={15} /> {deal.contact_phone}</a>
        )}
        {deal.contact_email && <button type="button" aria-expanded={composing} onClick={() => setComposing((v) => !v)} className={LINK}><Mail size={15} /> ส่งอีเมล</button>}
      </div>
      {composing && deal.contact_email && (
        <div className="space-y-3 rounded-xl bg-sunken p-3">
          <select aria-label="แม่แบบอีเมล" value={templateId} onChange={(e) => setTemplateId(e.target.value)} className="field h-9 text-[13px]">
            <option value="">{templates.length ? 'ไม่ใช้แม่แบบ' : 'ยังไม่มีแม่แบบ สร้างได้ในหน้าเครื่องมือ'}</option>
            {templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
          {template && (
            <div className="text-[13px] text-ink">
              <p className="font-medium">{subject}</p>
              <p className="mt-1 max-h-40 overflow-y-auto whitespace-pre-wrap leading-relaxed text-ink-2">{body}</p>
            </div>
          )}
          <div className="flex justify-end gap-2">
            {template && <Button variant="outline" size="sm" onClick={copy}><Copy size={14} /> คัดลอก</Button>}
            <Button size="sm" onClick={openMail}>เปิดแอปอีเมล</Button>
          </div>
        </div>
      )}
    </section>
  );
}
