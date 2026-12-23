import { useState } from 'react';
import { STAGES, STAGE_COLORS } from '../../lib/constants';
import { AUTO_TASK_RULES, loadAutoTaskSettings, saveAutoTaskSettings } from '../../utils/autoTaskSettings';
import { DEFAULT_STAGE_PROBABILITY } from '../../utils/salesIntelligence';
import { Section, Switch } from './parts';

const due = (days) => (days === 1 ? 'พรุ่งนี้' : days >= 30 ? `อีก ${Math.round(days / 30)} เดือน` : `อีก ${days} วัน`);

/** The six deal stages, with the follow-up task each one creates. */
export function PipelineSection() {
  const [tasks, setTasks] = useState(() => loadAutoTaskSettings());
  const toggle = (stage, on) => {
    const next = { ...tasks, [stage]: on };
    setTasks(next);
    saveAutoTaskSettings(next);
  };

  return (
    <Section title="ขั้นตอนดีล" note="เมื่อย้ายดีลเข้าขั้นที่เปิดสวิตช์ไว้ ระบบจะสร้างงานติดตามให้ มีผลเฉพาะเบราว์เซอร์นี้">
      <ul className="divide-y divide-line border-y border-line">
        {STAGES.map(({ id, label }) => {
          const rule = AUTO_TASK_RULES[id];
          return (
            <li key={id} className="flex items-center gap-3 py-3">
              <span className="h-3 w-3 shrink-0 rounded-sm" style={{ backgroundColor: STAGE_COLORS[id] }} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-ink">
                  {label} <span className="font-normal text-ink-3">โอกาสปิด {DEFAULT_STAGE_PROBABILITY[id]}%</span>
                </p>
                {rule && <p className="mt-0.5 text-[13px] text-ink-3">{rule.title} ({due(rule.daysAhead)})</p>}
              </div>
              {rule && <Switch label={`สร้างงานเมื่อย้ายเป็น${label}`} checked={tasks[id] !== false} onChange={(on) => toggle(id, on)} />}
            </li>
          );
        })}
      </ul>
    </Section>
  );
}
