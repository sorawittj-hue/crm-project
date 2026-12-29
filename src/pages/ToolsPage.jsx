import { Suspense, lazy } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Battery, Calculator, ClipboardCheck, Cloud, HardDrive, Laptop, Mail } from 'lucide-react';
import PageHeader from '../components/layout/PageHeader';
import DealCalculator from '../components/tools/DealCalculator';
import EmailTemplates from '../components/tools/EmailTemplates';
import RaidCalculator from '../components/tools/RaidCalculator';
import SpecGuide from '../components/tools/SpecGuide';
import UPSCalculator from '../components/tools/UPSCalculator';
import { RowsSkeleton } from '../components/ui/Skeleton';
import { HARDWARE_DB } from '../data/hardwareGuide';
import { SOFTWARE_DB } from '../data/softwareGuide';
import { cn } from '../lib/utils';

const IctTool = lazy(() => import('../components/tools/ict/IctTool'));

const HARDWARE_GROUPS = [['laptop', 'โน้ตบุ๊กและเวิร์กสเตชัน'], ['server', 'เซิร์ฟเวอร์'], ['network', 'เครือข่าย']];
const SOFTWARE_GROUPS = [['cloud', 'คลาวด์'], ['cybersecurity', 'ความปลอดภัย'], ['backup', 'สำรองข้อมูล'], ['virtualization', 'Virtualization']];

const TOOLS = [
  { key: 'email', icon: Mail, title: 'แม่แบบอีเมล', hint: 'อีเมลที่ส่งบ่อย กดคัดลอกแล้วส่งได้เลย', render: () => <EmailTemplates /> },
  { key: 'roi', icon: Calculator, title: 'คำนวณกำไรดีล', hint: 'กำไร margin และราคาที่ควรตั้ง', render: () => <DealCalculator /> },
  { key: 'ups', icon: Battery, title: 'คำนวณ UPS', hint: 'ขนาดเครื่องและแบตเตอรี่ที่ต้องใช้', render: () => <UPSCalculator /> },
  { key: 'raid', icon: HardDrive, title: 'คำนวณ RAID', hint: 'เทียบพื้นที่และความทนทานทุกระดับ', render: () => <RaidCalculator /> },
  { key: 'ict', icon: ClipboardCheck, title: 'แกะ TOR และสเปก ICT', hint: 'บอกสเปกที่ผ่าน เลือกรุ่นที่เสนอได้ แล้วออกใบเสนอราคา', render: () => <Suspense fallback={<RowsSkeleton rows={6} />}><IctTool /></Suspense> },
  { key: 'hardware', icon: Laptop, title: 'คู่มือเลือกฮาร์ดแวร์', hint: 'PC เซิร์ฟเวอร์ และเครือข่าย ตามลักษณะงาน', render: () => <SpecGuide data={HARDWARE_DB} groups={HARDWARE_GROUPS} /> },
  { key: 'software', icon: Cloud, title: 'คู่มือซอฟต์แวร์และคลาวด์', hint: 'คลาวด์ ความปลอดภัย สำรองข้อมูล และ VM', render: () => <SpecGuide data={SOFTWARE_DB} groups={SOFTWARE_GROUPS} /> },
];

export default function ToolsPage() {
  const [params, setParams] = useSearchParams();
  const tool = TOOLS.find((t) => t.key === params.get('tool')) || TOOLS[0];
  const open = (key) => setParams({ tool: key }, { replace: true });

  return (
    <div className="space-y-6">
      <PageHeader title="เครื่องมือ" className="mb-0" />
      <select aria-label="เลือกเครื่องมือ" value={tool.key} onChange={(e) => open(e.target.value)} className="field h-11 lg:hidden">
        {TOOLS.map((t) => <option key={t.key} value={t.key}>{t.title}</option>)}
      </select>
      <div className="items-start gap-14 lg:grid lg:grid-cols-[208px_minmax(0,1fr)]">
        <nav aria-label="เครื่องมือ" className="hidden space-y-0.5 lg:-ml-3 lg:block">
          {TOOLS.map(({ key, icon: Icon, title }) => (
            <button
              key={key}
              type="button"
              onClick={() => open(key)}
              aria-current={tool.key === key ? 'page' : undefined}
              className={cn('flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition-colors', tool.key === key ? 'bg-sunken font-medium text-ink [&>svg]:text-brand-ink' : 'text-ink-2 hover:text-ink [&>svg]:text-ink-3')}
            >
              <Icon size={17} className="shrink-0" /> {title}
            </button>
          ))}
        </nav>
        <section className="min-w-0 lg:pt-1">
          <h2 className="text-[17px] font-semibold text-ink">{tool.title}</h2>
          <p className="mb-6 mt-0.5 text-[13px] text-ink-3">{tool.hint}</p>
          <div key={tool.key}>{tool.render()}</div>
        </section>
      </div>
    </div>
  );
}
