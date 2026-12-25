import { useRef, useState } from 'react';
import { ImagePlus } from 'lucide-react';
import { useAccessGuard } from '../../hooks/useAccessGuard';
import { useAuth } from '../../hooks/useAuth';
import { useSettings, useUpdateSettings } from '../../hooks/useSettings';
import { useMyProfile } from '../../hooks/useUserProfiles';
import { shrinkImage } from '../../utils/shrinkImage';
import { Button } from '../ui/Button';
import Field from '../ui/Field';
import { useToast } from '../ui/Toast';
import { Row, Rows, Section, Switch } from './parts';

const TOP = ['company_name', 'company_industry'];
const PROFILE = ['address', 'tax_id', 'phone', 'email', 'logo', 'quote_prefix', 'quote_valid_days', 'quote_terms'];

export function CompanySection() {
  const { user } = useAuth();
  const { data: me } = useMyProfile(user?.id);
  const { data: settings } = useSettings();
  const update = useUpdateSettings();
  const { guard } = useAccessGuard();
  const { error } = useToast();
  const logoRef = useRef(null);
  const [draft, setDraft] = useState({});
  const saved = {
    ...Object.fromEntries(TOP.map((key) => [key, settings?.[key] || ''])),
    ...Object.fromEntries(PROFILE.map((key) => [key, String(settings?.company_profile?.[key] ?? '')])),
  };
  const form = { ...saved, ...draft };
  const changed = Object.keys(draft).some((key) => draft[key] !== saved[key]);
  const setTo = (key, value) => setDraft((d) => ({ ...d, [key]: value }));
  const bind = (key) => ({ value: form[key], onChange: (e) => setTo(key, e.target.value) });

  const pickLogo = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      setTo('logo', await shrinkImage(file));
    } catch (err) {
      error(err.message);
    }
  };

  const save = (e) => {
    e.preventDefault();
    const profile = Object.fromEntries(PROFILE.map((key) => [key, form[key].trim()]).filter(([, value]) => value));
    guard(() => update.mutate(
      { company_name: form.company_name.trim(), company_industry: form.company_industry.trim(), company_profile: { ...settings?.company_profile, ...Object.fromEntries(PROFILE.map((key) => [key, undefined])), ...profile } },
      { onSuccess: () => setDraft({}) },
    ));
  };

  return (
    <div className="space-y-4">
      <Section title="บริษัท" note={me && me.role !== 'admin' && !settings?.company_name ? 'เว้นว่างไว้ได้ ใบเสนอราคาจะใช้ข้อมูลบริษัทที่ผู้ดูแลตั้งไว้' : 'ชื่อ ที่อยู่ และโลโก้จะขึ้นบนใบเสนอราคา'}>
        <form onSubmit={save} className="space-y-4">
          <div className="flex items-center gap-4">
            <span className="grid h-16 w-28 shrink-0 place-items-center overflow-hidden rounded-xl border border-line bg-white p-1.5">
              {form.logo ? <img src={form.logo} alt="โลโก้บริษัท" className="max-h-full max-w-full object-contain" /> : <ImagePlus size={20} className="text-[#8a94a6]" />}
            </span>
            <input ref={logoRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" aria-label="ไฟล์โลโก้" onChange={pickLogo} />
            <span className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={() => logoRef.current?.click()}>{form.logo ? 'เปลี่ยนโลโก้' : 'ใส่โลโก้'}</Button>
              {form.logo && <Button variant="ghost" size="sm" onClick={() => setTo('logo', '')}>เอาออก</Button>}
            </span>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="ชื่อบริษัท" {...bind('company_name')} />
            <Field label="อุตสาหกรรม" {...bind('company_industry')} />
            <Field as="textarea" rows={2} label="ที่อยู่" className="sm:col-span-2" {...bind('address')} />
            <Field label="เลขผู้เสียภาษี" inputMode="numeric" {...bind('tax_id')} />
            <Field label="โทรศัพท์" type="tel" {...bind('phone')} />
            <Field label="อีเมลบนเอกสาร" type="email" className="sm:col-span-2" {...bind('email')} />
          </div>
          <h3 className="border-t border-line pt-5 text-[15px] font-semibold text-ink">ใบเสนอราคา</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="ตัวอักษรนำหน้าเลขที่" placeholder="QT" maxLength={8} {...bind('quote_prefix')} />
            <Field label="ยืนราคากี่วัน" type="number" min="1" max="365" placeholder="30" {...bind('quote_valid_days')} />
            <Field as="textarea" rows={3} label="เงื่อนไขที่ใช้ประจำ" className="sm:col-span-2" placeholder={'ชำระภายใน 30 วันหลังส่งของ\nรับประกันตามเงื่อนไขผู้ผลิต'} {...bind('quote_terms')} />
          </div>
          <div className="flex justify-end"><Button type="submit" disabled={!changed || update.isPending}>บันทึก</Button></div>
        </form>
      </Section>
      <Section title="AI">
        <Rows>
          <Row label="ใช้ AI ช่วยร่างข้อความและวิเคราะห์" note="ระบบส่งเฉพาะข้อมูลที่ใช้ตอบไปที่ Google Gemini เมื่อปิดจะไม่ส่งเลย">
            <Switch label="ใช้ AI" checked={!settings?.disable_ai} onChange={(on) => guard(() => update.mutate({ disable_ai: !on }))} />
          </Row>
        </Rows>
      </Section>
    </div>
  );
}
