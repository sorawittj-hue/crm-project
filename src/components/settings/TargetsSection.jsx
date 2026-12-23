import { useAccessGuard } from '../../hooks/useAccessGuard';
import { useSettings, useUpdateSettings } from '../../hooks/useSettings';
import { useTeam } from '../../hooks/useTeam';
import { formatFullCurrency } from '../../lib/formatters';
import { Row, Rows, Section } from './parts';
import TargetForm from './TargetForm';

export function TargetsSection() {
  const { data: settings } = useSettings();
  const { data: team = [] } = useTeam();
  const updateSettings = useUpdateSettings();
  const { guard } = useAccessGuard();
  const fromMembers = team.reduce((sum, m) => sum + (Number(m.goal) || 0), 0);

  return (
    <Section title="เป้าทีม" note="เป้าส่วนตัวของแต่ละคนตั้งแยกในหน้าบัญชี">
      <TargetForm label="เป้าทีมต่อเดือน" value={Number(settings?.monthly_target) || 0} onSave={async (monthly_target) => guard(() => updateSettings.mutateAsync({ monthly_target }))} />
      {fromMembers > 0 && (
        <div className="mt-5">
          <Rows>
            {team.filter((m) => Number(m.goal) > 0).map((m) => <Row key={m.id} label={m.name} note={m.role}>{formatFullCurrency(m.goal)}</Row>)}
            <Row label="รวมเป้ารายคน">{formatFullCurrency(fromMembers)}</Row>
          </Rows>
          <p className="mt-3 text-[13px] text-ink-3">เมื่อมีเป้ารายคน หน้าวันนี้และรายงานจะใช้ยอดรวมนี้เป็นเป้าทีม</p>
        </div>
      )}
    </Section>
  );
}
