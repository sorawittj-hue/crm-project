import { useSearchParams } from 'react-router-dom';
import { Bell, Building2, Database, History, ListTree, Loader2, Plug, ShieldCheck, Target, Trash2, User, Users } from 'lucide-react';
import PageHeader from '../components/layout/PageHeader';
import { AccountSection } from '../components/settings/AccountSection';
import { AuditLogSection } from '../components/settings/AuditLogSection';
import { BackupSection } from '../components/settings/BackupSection';
import { CompanySection } from '../components/settings/CompanySection';
import { CustomFieldsSection } from '../components/settings/CustomFieldsSection';
import { IntegrationSection } from '../components/settings/IntegrationSection';
import { NotificationSection } from '../components/settings/NotificationSection';
import { PipelineSection } from '../components/settings/PipelineSection';
import { TargetsSection } from '../components/settings/TargetsSection';
import { TeamSection } from '../components/settings/TeamSection';
import { TrashSection } from '../components/settings/TrashSection';
import { UsersSection } from '../components/settings/UsersSection';
import { useAuth } from '../hooks/useAuth';
import { useSettings } from '../hooks/useSettings';
import { useTeam } from '../hooks/useTeam';
import { useMyProfile } from '../hooks/useUserProfiles';
import { cn } from '../lib/utils';

const GROUPS = [
  {
    label: 'ของฉัน',
    items: [
      { id: 'account', label: 'บัญชีและเป้าส่วนตัว', icon: User, render: () => <AccountSection /> },
      { id: 'notifications', label: 'การแจ้งเตือน', icon: Bell, render: () => <NotificationSection /> },
    ],
  },
  {
    label: 'ทีมขาย',
    items: [
      { id: 'targets', label: 'เป้าทีม', icon: Target, render: () => <TargetsSection /> },
      { id: 'team', label: 'ทีมงาน', icon: Users, render: () => <TeamSection /> },
      { id: 'pipeline', label: 'ขั้นตอนดีล', icon: ListTree, render: () => <div className="space-y-6"><PipelineSection /><CustomFieldsSection /></div> },
      { id: 'company', label: 'บริษัท ใบเสนอราคา AI', icon: Building2, render: () => <CompanySection /> },
    ],
  },
  {
    label: 'ข้อมูล',
    items: [
      { id: 'data', label: 'สำรองและส่งออก', icon: Database, render: () => <BackupSection /> },
      { id: 'trash', label: 'ถังขยะ', icon: Trash2, render: () => <TrashSection /> },
      { id: 'plugins', label: 'การเชื่อมต่อและสรุปเช้า', icon: Plug, render: () => <IntegrationSection /> },
    ],
  },
];
const ADMIN_GROUP = {
  label: 'ผู้ดูแล',
  items: [
    { id: 'users', label: 'ผู้ใช้งาน', icon: ShieldCheck, render: () => <UsersSection /> },
    { id: 'audit', label: 'ประวัติการทำงาน', icon: History, render: () => <AuditLogSection /> },
  ],
};

export default function SettingsPage() {
  const [params, setParams] = useSearchParams();
  const { user } = useAuth();
  const { data: profile } = useMyProfile(user?.id);
  const { isLoading: settingsLoading } = useSettings();
  const { isLoading: teamLoading } = useTeam();

  const groups = profile?.role === 'admin' ? [...GROUPS, ADMIN_GROUP] : GROUPS;
  const items = groups.flatMap((g) => g.items);
  const active = items.find((i) => i.id === params.get('section')) || items[0];
  const open = (id) => setParams({ section: id }, { replace: true });

  if (settingsLoading || teamLoading) {
    return <p className="flex min-h-[50vh] items-center justify-center gap-2 text-sm text-ink-3"><Loader2 className="animate-spin" size={18} /> กำลังโหลดการตั้งค่า</p>;
  }

  return (
    <div className="space-y-6">
      <PageHeader title="ตั้งค่า" className="mb-0" />
      <div className="flex flex-col gap-6 lg:flex-row lg:gap-14">
        <div className="shrink-0 lg:w-52">
          <select aria-label="หัวข้อการตั้งค่า" value={active.id} onChange={(e) => open(e.target.value)} className="field h-11 lg:hidden">
            {groups.map((group) => (
              <optgroup key={group.label} label={group.label}>
                {group.items.map((i) => <option key={i.id} value={i.id}>{i.label}</option>)}
              </optgroup>
            ))}
          </select>
          <nav className="sticky top-4 hidden space-y-5 lg:-ml-3 lg:block" aria-label="หัวข้อการตั้งค่า">
            {groups.map((group) => (
              <div key={group.label}>
                <p className="mb-1 px-3 text-xs text-ink-3">{group.label}</p>
                {group.items.map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    aria-current={active.id === id ? 'page' : undefined}
                    onClick={() => open(id)}
                    className={cn('flex h-9 w-full items-center gap-2.5 rounded-lg px-3 text-left text-sm transition-colors', active.id === id ? 'bg-sunken font-medium text-ink [&>svg]:text-brand-ink' : 'text-ink-2 hover:text-ink [&>svg]:text-ink-3')}
                  >
                    <Icon size={16} /> {label}
                  </button>
                ))}
              </div>
            ))}
          </nav>
        </div>
        <div key={active.id} className="min-w-0 max-w-3xl flex-1 lg:pt-1">{active.render()}</div>
      </div>
    </div>
  );
}
