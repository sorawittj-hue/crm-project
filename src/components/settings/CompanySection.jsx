import { useState } from 'react';
import { useAccessGuard } from '../../hooks/useAccessGuard';
import { useSettings, useUpdateSettings } from '../../hooks/useSettings';
import { Button } from '../ui/Button';
import Field from '../ui/Field';
import { Row, Rows, Section, Switch } from './parts';

export function CompanySection() {
  const { data: settings } = useSettings();
  const update = useUpdateSettings();
  const { guard } = useAccessGuard();
  const [draft, setDraft] = useState({});
  const form = { company_name: settings?.company_name || '', company_industry: settings?.company_industry || '', ...draft };
  const changed = Object.keys(draft).some((key) => draft[key] !== (settings?.[key] || ''));
  const set = (key) => (e) => setDraft((d) => ({ ...d, [key]: e.target.value }));

  const save = (e) => {
    e.preventDefault();
    guard(() => update.mutate(draft, { onSuccess: () => setDraft({}) }));
  };

  return (
    <div className="space-y-4">
      <Section title="บริษัท">
        <form onSubmit={save} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="ชื่อบริษัท" value={form.company_name} onChange={set('company_name')} />
            <Field label="อุตสาหกรรม" value={form.company_industry} onChange={set('company_industry')} />
          </div>
          <div className="flex justify-end"><Button type="submit" disabled={!changed || update.isPending}>บันทึก</Button></div>
        </form>
      </Section>
      <Section title="AI">
        <Rows>
          <Row label="ใช้ AI ช่วยร่างข้อความและวิเคราะห์" note="เมื่อปิด ระบบจะไม่ส่งข้อมูลของคุณให้ AI">
            <Switch label="ใช้ AI" checked={!settings?.disable_ai} onChange={(on) => guard(() => update.mutate({ disable_ai: !on }))} />
          </Row>
        </Rows>
      </Section>
    </div>
  );
}
