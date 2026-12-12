import { useState } from 'react';
import { ListChecks } from 'lucide-react';
import { cn } from '../../lib/utils';
import { useToast } from '../ui/Toast';
import {
  AUTO_TASK_RULES,
  loadAutoTaskSettings,
  saveAutoTaskSettings,
} from '../../utils/autoTaskSettings';

function dueLabel(days) {
  if (days === 1) return 'พรุ่งนี้';
  if (days >= 30) return `อีก ${Math.round(days / 30)} เดือน`;
  return `อีก ${days} วัน`;
}

/**
 * On/off switches for the follow-up task created when a deal changes stage.
 * Defaults are all on, which matches the old behaviour.
 */
export function AutoTaskSection() {
  const toast = useToast();
  const [settings, setSettings] = useState(() => loadAutoTaskSettings());

  const toggle = (stage) => {
    const next = { ...settings, [stage]: !settings[stage] };
    setSettings(next);
    saveAutoTaskSettings(next);
    toast.success(next[stage] ? 'เปิดการสร้าง task อัตโนมัติแล้ว' : 'ปิดการสร้าง task อัตโนมัติแล้ว');
  };

  return (
    <div className="bg-[#FAF9F5]/95 dark:bg-[#1A1B1F]/95 backdrop-blur-xl border border-black/[0.07] dark:border-white/10 rounded-[28px] p-6 shadow-sm">
      <div className="flex items-start gap-3 mb-5">
        <div className="w-10 h-10 rounded-2xl bg-[#222326] dark:bg-[#FACC15] text-white dark:text-[#18181A] flex items-center justify-center shrink-0">
          <ListChecks size={18} />
        </div>
        <div>
          <h3 className="text-base font-black text-[#18181A] dark:text-white">Task อัตโนมัติเมื่อเปลี่ยนสถานะดีล</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
            ปิดอันที่ไม่ได้ใช้ เพื่อไม่ให้มี task ค้างในหน้าแรก ใช้กับการเปลี่ยนสถานะครั้งต่อไปเท่านั้น task ที่สร้างไปแล้วไม่ถูกลบ
          </p>
        </div>
      </div>

      <div className="space-y-2">
        {Object.entries(AUTO_TASK_RULES).map(([stage, rule]) => {
          const on = settings[stage] !== false;
          return (
            <div
              key={stage}
              className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-white dark:bg-[#1D1E22] border border-slate-100 dark:border-white/10"
            >
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#18181A] dark:text-white">{rule.label}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {rule.title} · {dueLabel(rule.daysAhead)}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={on}
                aria-label={`สร้าง task อัตโนมัติเมื่อ${rule.label}`}
                onClick={() => toggle(stage)}
                className={cn(
                  'relative w-11 h-6 rounded-full transition-colors shrink-0 cursor-pointer',
                  on ? 'bg-[#222326] dark:bg-[#FACC15]' : 'bg-slate-200 dark:bg-white/15',
                )}
              >
                <span
                  className={cn(
                    'absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white dark:bg-[#18181A] shadow transition-transform',
                    on && 'translate-x-5',
                  )}
                />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
