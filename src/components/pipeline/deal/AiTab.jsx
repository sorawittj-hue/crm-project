import { useState } from 'react';
import { Loader2, Sparkles } from 'lucide-react';
import { formatFullCurrency } from '../../../lib/formatters';
import { STAGE_LABELS } from '../../../lib/constants';
import { callGeminiAPI } from '../../../services/ai';
import { Button } from '../../ui/Button';

const RISK = { low: ['ต่ำ', 'text-good'], medium: ['ปานกลาง', 'text-warn'], high: ['สูง', 'text-bad'] };
const SCHEMA = {
  type: 'OBJECT',
  properties: {
    win_likelihood: { type: 'NUMBER', description: 'โอกาสปิดดีล 0-100' },
    risk_level: { type: 'STRING', description: 'low, medium หรือ high' },
    strategy: { type: 'ARRAY', items: { type: 'STRING' }, description: 'คำแนะนำ 3 ข้อ ภาษาไทย ข้อละหนึ่งประโยค' },
    next_step: { type: 'STRING', description: 'สิ่งที่ควรทำถัดไปหนึ่งอย่าง ภาษาไทย' },
  },
  required: ['win_likelihood', 'risk_level', 'strategy', 'next_step'],
};

export default function AiTab({ deal, activities, canUseAi, onLocked }) {
  const [state, setState] = useState({ status: 'idle' });

  const analyze = async () => {
    if (!canUseAi) return onLocked();
    setState({ status: 'loading' });
    const history = activities.slice(0, 8).map((a) => `- ${a.title}`).join('\n') || 'ไม่มี';
    const result = await callGeminiAPI(`วิเคราะห์ดีลขายนี้จากข้อมูลที่มีเท่านั้น
ดีล: ${deal.title} ของ ${deal.company || 'ไม่ระบุ'}
มูลค่า: ${formatFullCurrency(deal.value)} ขั้นตอน: ${STAGE_LABELS[deal.stage]} โอกาสที่ผู้ขายประเมิน: ${deal.probability || 0}%
วันปิดที่ตั้งไว้: ${deal.expected_close_date?.slice(0, 10) || 'ไม่ระบุ'} ขั้นตอนถัดไป: ${deal.next_step || 'ไม่มี'}
ประวัติล่าสุด:
${history}`, SCHEMA);
    if (result?.disabled) setState({ status: 'off' });
    else if (result?.next_step) setState({ status: 'done', result });
    else setState({ status: 'error' });
    return undefined;
  };

  const { status, result } = state;
  if (status === 'done') {
    const [riskLabel, riskTone] = RISK[result.risk_level] || RISK.medium;
    const strategy = Array.isArray(result.strategy) ? result.strategy : [result.strategy];
    return (
      <div className="space-y-5">
        <dl className="grid grid-cols-2 gap-4">
          <div><dt className="text-[13px] text-ink-3">AI ประเมินโอกาสปิด</dt><dd className="number-display text-3xl text-ink">{Math.round(result.win_likelihood)}%</dd></div>
          <div><dt className="text-[13px] text-ink-3">ความเสี่ยง</dt><dd className={`text-3xl font-semibold ${riskTone}`}>{riskLabel}</dd></div>
        </dl>
        <div>
          <h3 className="text-[15px] font-semibold text-ink">ทำต่อ</h3>
          <p className="mt-1 text-sm text-ink">{result.next_step}</p>
        </div>
        <div>
          <h3 className="text-[15px] font-semibold text-ink">คำแนะนำ</h3>
          <ul className="mt-1 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-ink-2">{strategy.filter(Boolean).map((s) => <li key={s}>{s}</li>)}</ul>
        </div>
        <Button variant="outline" size="sm" onClick={analyze}>วิเคราะห์ใหม่</Button>
      </div>
    );
  }

  return (
    <div className="py-10 text-center">
      <p className="mx-auto max-w-xs text-sm text-ink-2">
        {status === 'off' ? 'AI ปิดอยู่ เปิดได้ในหน้าตั้งค่า หัวข้อบริษัทและ AI'
          : status === 'error' ? 'AI ยังวิเคราะห์ไม่ได้ตอนนี้ ลองใหม่อีกครั้ง'
            : canUseAi ? 'ให้ AI อ่านข้อมูลและประวัติดีลนี้ แล้วประเมินโอกาสปิด ความเสี่ยง และสิ่งที่ควรทำต่อ'
              : 'AI ช่วยประเมินโอกาสปิดและแนะนำสิ่งที่ควรทำต่อ ใช้ได้เมื่อเปิดใช้งานเต็ม'}
      </p>
      {status !== 'off' && (
        <Button className="mt-4" onClick={analyze} disabled={status === 'loading'}>
          {status === 'loading' ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />} {status === 'loading' ? 'กำลังวิเคราะห์' : 'วิเคราะห์ดีลนี้'}
        </Button>
      )}
    </div>
  );
}
