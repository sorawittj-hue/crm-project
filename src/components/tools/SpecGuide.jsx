import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Copy, Lightbulb } from 'lucide-react';
import { Button } from '../ui/Button';
import { useToast } from '../ui/Toast';
import { cn } from '../../lib/utils';

const SPEC_LABELS = {
  cpu: 'CPU', ram: 'RAM', gpu: 'GPU', storage: 'ที่เก็บข้อมูล', display: 'จอ', budget: 'งบประมาณ', form_factor: 'ตัวเครื่อง',
  network: 'เครือข่าย', class: 'มาตรฐาน', throughput: 'ความเร็ว', uplink: 'พอร์ตเชื่อมต่อขึ้น', features: 'ความสามารถ',
  recommendation: 'รุ่นที่แนะนำ', ports: 'พอร์ต', poe: 'จ่ายไฟ PoE', management: 'การจัดการ', interfaces: 'พอร์ต',
  compute: 'ประมวลผล', scaling: 'การขยายระบบ', cost_optimization: 'ลดต้นทุน', identity: 'ระบบตัวตน', hybrid: 'เชื่อมกับเครื่องในองค์กร',
  benefits: 'สิทธิ์ที่ใช้ได้', technology: 'เทคโนโลยี', concept: 'แนวคิด', deployment: 'การติดตั้ง', strategy: 'หลักการ',
  storage_target: 'ปลายทางเก็บข้อมูล', coverage: 'ครอบคลุม', retention: 'ระยะเก็บ', options: 'ตัวเลือก',
};
const specLabel = (key) => SPEC_LABELS[key] || key.replace(/_/g, ' ');

/** Browse a reference guide: pick a group, pick a use case, copy the spec into a quote. */
export default function SpecGuide({ data, groups }) {
  const { success, error } = useToast();
  const [group, setGroup] = useState(groups[0][0]);
  const [picked, setPicked] = useState(null);
  const [copied, setCopied] = useState(false);
  const profiles = data[group].categories;
  const profile = profiles.find((p) => p.id === picked) || profiles[0];
  const specs = Object.entries(profile.specs);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText([profile.label, ...specs.map(([k, v]) => `${specLabel(k)}: ${v}`)].join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      success('คัดลอกสเปกแล้ว');
    } catch {
      error('คัดลอกไม่ได้ เบราว์เซอร์ไม่อนุญาต');
    }
  };

  return (
    <div className="space-y-5">
      <div className="seg max-w-full overflow-x-auto no-scrollbar">
        {groups.map(([id, label]) => (
          <button key={id} type="button" aria-pressed={group === id} onClick={() => { setGroup(id); setPicked(null); }}>{label}</button>
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
        <ul className="space-y-1">
          {profiles.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                aria-pressed={p === profile}
                onClick={() => setPicked(p.id)}
                className={cn('w-full rounded-lg px-3 py-2.5 text-left transition-colors', p === profile ? 'bg-brand-soft' : 'hover:bg-sunken')}
              >
                <span className={cn('block text-sm font-medium', p === profile ? 'text-brand-ink' : 'text-ink')}>{p.label}</span>
                <span className="mt-0.5 block text-[13px] text-ink-3">{p.desc}</span>
              </button>
            </li>
          ))}
        </ul>
        <div className="min-w-0">
          <div className="flex items-start justify-between gap-3">
            <h3 className="text-lg font-semibold text-ink">{profile.label}</h3>
            <Button variant="outline" size="sm" onClick={copy}>{copied ? <Check size={14} /> : <Copy size={14} />} คัดลอกสเปก</Button>
          </div>
          <dl className="mt-3 divide-y divide-line border-y border-line">
            {specs.map(([key, value]) => (
              <div key={key} className="grid gap-x-4 py-2.5 sm:grid-cols-[160px_minmax(0,1fr)]">
                <dt className="text-[13px] text-ink-3">{specLabel(key)}</dt>
                <dd className="text-sm text-ink">{value}</dd>
              </div>
            ))}
          </dl>
          {profile.proTip && (
            <p className="mt-4 flex gap-3 rounded-xl bg-sunken p-4 text-sm leading-relaxed text-ink-2">
              <Lightbulb size={18} className="mt-0.5 shrink-0 text-warn" /> {profile.proTip}
            </p>
          )}
          {profile.ict && (
            <p className="mt-4 text-sm text-ink-2">
              ขายหน่วยงานรัฐ? <Link to={`/tools?tool=ict&view=list&kind=${profile.ict}`} className="link">ดูราคากลางและสเปกขั้นต่ำตามเกณฑ์ ICT</Link>
            </p>
          )}
          <p className="mt-3 text-xs text-ink-3">ข้อมูลอ้างอิงกลางปี 2026 ราคาเป็นค่าประมาณ ตรวจสอบกับผู้จำหน่ายก่อนเสนอลูกค้า</p>
        </div>
      </div>
    </div>
  );
}
