import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, Tooltip, XAxis, YAxis } from 'recharts';
import { ArrowRight, Loader2, Sparkles } from 'lucide-react';
import SafeResponsiveContainer from '../charts/SafeResponsiveContainer';
import { Button } from '../ui/Button';
import { callGeminiAPI } from '../../services/ai';
import { formatCurrency } from '../../lib/formatters';
import { axis, niceMax } from '../charts/axis';
import { Legend, MonthTip, Panel } from './parts';

const BRAND = 'rgb(var(--c-chart))';
const SOFT = 'rgb(var(--c-chart-soft))';
const MID = 'rgb(var(--c-chart-mid))';

const ACTIONS = {
  'coverage-gap': ['ดีลที่มีอยู่ยังไม่พอถึงเป้า', 'ขาดอีก'],
  'rescue-risk': ['ดีลใหญ่ที่เงียบไป', 'คิดตามโอกาส'],
  'commit-next-30': ['ดีลที่จะปิดใน 30 วัน', 'คิดตามโอกาส'],
  'missing-next-step': ['ดีลที่ยังไม่มีขั้นตอนถัดไป', 'คิดตามโอกาส'],
  'stale-pipeline': ['ดีลที่ขาดการติดต่อ', 'คิดตามโอกาส'],
};

const QUESTIONS = [
  { id: 'risk', label: 'ดีลไหนเสี่ยงที่สุด', link: ['/pipeline?filter=at-risk', 'เปิดดีลที่เงียบ'] },
  { id: 'quota', label: 'เดือนนี้จะถึงเป้าไหม', link: ['/settings?section=targets', 'ปรับเป้า'] },
  { id: 'bottleneck', label: 'ติดขัดที่ขั้นไหน', link: ['/tools', 'เปิดแม่แบบอีเมล'] },
];

function buildPrompt(id, intel, target) {
  const baht = (v) => `${Math.round(v || 0).toLocaleString('th-TH')} บาท`;
  const facts = [
    `ยอดปิดได้เดือนนี้: ${baht(intel.currentMonthWonValue)}`,
    target > 0 && `เป้าเดือนนี้: ${baht(target)}`,
    `มูลค่าดีลที่เปิดอยู่คิดตามโอกาสปิด: ${baht(intel.weightedPipelineValue)}`,
    `ดีลที่คาดว่าจะปิดใน 30 วัน: ${intel.closingSoonDeals?.length || 0} ดีล`,
    `ดีลใหญ่ที่เสี่ยง: ${intel.highImpactRisks?.length || 0} ดีล มูลค่า ${baht(intel.atRiskValue)}`,
    `ดีลที่ขาดการติดต่อ: ${intel.staleDeals?.length || 0} ดีล`,
    `ดีลที่ไม่มีขั้นตอนถัดไป: ${intel.noNextStepDeals?.length || 0} ดีล`,
    `อัตราปิดได้: ${intel.winRate || 0}%`,
  ].filter(Boolean).join('\n');
  const ask = {
    risk: 'บอกความเสี่ยงหลักและวิธีดึงดีลกลับมา',
    quota: 'ประเมินว่าเดือนนี้จะถึงเป้าหรือไม่ และต้องทำอะไรจึงจะถึง',
    bottleneck: 'หาจุดที่งานขายติดขัดและวิธีแก้',
  }[id];
  return `คุณเป็นที่ปรึกษาการขาย B2B ใช้เฉพาะข้อมูลด้านล่าง ห้ามแต่งตัวเลขเพิ่ม\n\n${facts}\n\n${ask} ตอบเป็นภาษาไทย 5 ข้อสั้นๆ แต่ละข้อทำได้จริงในสัปดาห์นี้ ไม่ใช้ markdown`;
}

function Advisor({ intelligence, target }) {
  const navigate = useNavigate();
  const [state, setState] = useState({ id: null, loading: false, text: '' });
  const current = QUESTIONS.find((q) => q.id === state.id);

  const ask = async (id) => {
    setState({ id, loading: true, text: '' });
    let text;
    try {
      text = await callGeminiAPI(buildPrompt(id, intelligence, target));
    } catch {
      text = 'ขอคำแนะนำจาก AI ไม่ได้ในตอนนี้ ลองใหม่อีกครั้ง';
    }
    setState((s) => (s.id === id ? { id, loading: false, text } : s));
  };

  return (
    <Panel title="ถาม AI จากตัวเลขของคุณ" note="ส่งเฉพาะตัวเลขรวม ไม่ส่งชื่อลูกค้า">
      <div className="flex flex-wrap gap-2">
        {QUESTIONS.map((q) => (
          <Button key={q.id} variant="outline" size="sm" disabled={state.loading} onClick={() => ask(q.id)}>
            <Sparkles size={14} /> {q.label}
          </Button>
        ))}
      </div>
      {state.id && (
        <div className="mt-4 rounded-xl bg-sunken p-4 text-sm text-ink" aria-live="polite">
          {state.loading ? (
            <span className="flex items-center gap-2 text-ink-3"><Loader2 size={16} className="animate-spin" /> กำลังอ่านตัวเลข</span>
          ) : (
            <>
              <p className="whitespace-pre-line leading-relaxed">{state.text}</p>
              <button type="button" onClick={() => navigate(current.link[0])} className="mt-3 inline-flex items-center gap-1 text-[13px] link">
                {current.link[1]} <ArrowRight size={14} />
              </button>
            </>
          )}
        </div>
      )}
    </Panel>
  );
}

/** Twelve months of sales. With a sales file, each bar shows how much of it has a deal in the app. */
function SalesChart({ history, target, hasFile }) {
  const goal = target > 0 ? [{ label: `เป้า ${formatCurrency(target)}`, dashed: true }] : [];
  const parts = hasFile ? [{ label: 'จากดีล', color: BRAND }, { label: 'ยอดอื่น', color: MID }] : [];
  const value = hasFile ? 'sales' : 'won';
  return (
    <Panel
      title={hasFile ? 'ยอดขาย 12 เดือนล่าสุด' : 'ปิดได้ 12 เดือนล่าสุด'}
      note={hasFile ? 'ตามไฟล์ Excel ยอดอื่นคือส่วนที่ไม่มีดีลในแอพ' : 'นับตามวันที่ปิดจริง'}
      aside={<Legend items={[...parts, ...goal]} />}
    >
      <div className="h-60">
        <SafeResponsiveContainer
          label={hasFile ? 'ยอดขาย 12 เดือนล่าสุด' : 'ปิดได้ 12 เดือนล่าสุด'}
          table={{ head: ['เดือน', hasFile ? 'ยอดขาย' : 'ปิดได้', ...(hasFile ? ['จากดีล', 'ยอดอื่น'] : [])], rows: history.map((m) => [m.name, ...[m[value], ...(hasFile ? [m.fromDeals, m.other] : [])].map(formatCurrency)]) }}
        >
          <BarChart data={history} margin={{ top: 8, right: 4, left: 4, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
            <XAxis dataKey="name" axisLine={false} tickLine={false} tick={axis} />
            <YAxis width={56} axisLine={false} tickLine={false} tick={axis} tickCount={5} tickFormatter={formatCurrency} domain={[0, (max) => niceMax(Math.max(max, target || 0))]} />
            <Tooltip cursor={{ fill: 'rgb(var(--c-sunken))' }} content={<MonthTip lines={(p) => [[hasFile ? 'ยอดขาย' : 'ปิดได้', formatCurrency(p[value])], ...(hasFile ? [['จากดีล', formatCurrency(p.fromDeals)], ['ยอดอื่น', formatCurrency(p.other)]] : []), ...(target > 0 ? [['เทียบเป้า', `${Math.round((p[value] / target) * 100)}%`]] : [])]} />} />
            {hasFile ? (
              ['fromDeals', 'other'].map((key, i) => <Bar key={key} dataKey={key} stackId="sales" maxBarSize={24} fill={[BRAND, MID][i]} stroke="rgb(var(--c-canvas))" strokeWidth={1} radius={i ? [4, 4, 0, 0] : 0} isAnimationActive={false} />)
            ) : (
              <Bar dataKey="won" maxBarSize={24} radius={[4, 4, 0, 0]} isAnimationActive={false}>
                {history.map((m) => <Cell key={m.key} fill={m.isCurrent ? BRAND : MID} />)}
              </Bar>
            )}
            {target > 0 && <ReferenceLine y={target} stroke="rgb(var(--c-ink))" strokeDasharray="4 4" />}
          </BarChart>
        </SafeResponsiveContainer>
      </div>
    </Panel>
  );
}

export default function OverviewTab({ report, fileHistory, intelligence, target }) {
  const navigate = useNavigate();
  const { history, outlook, overdue, undated } = report;
  const actions = intelligence.executiveActions || [];

  return (
    <div className="space-y-10">
      <div className="grid gap-x-14 gap-y-10 xl:grid-cols-2">
        <SalesChart history={fileHistory || history} target={target} hasFile={Boolean(fileHistory)} />

        <Panel
          title="ที่คาดว่าจะปิด 6 เดือนข้างหน้า"
          note="ดีลที่เปิดอยู่ตอนนี้ ตามวันปิดที่ตั้งไว้"
          aside={<Legend items={[{ label: 'มูลค่าเต็ม', color: SOFT }, { label: 'คิดตามโอกาสปิด', color: BRAND }]} />}
        >
          <div className="h-60">
            <SafeResponsiveContainer
              label="ที่คาดว่าจะปิด 6 เดือนข้างหน้า"
              table={{ head: ['เดือน', 'ดีล', 'มูลค่าเต็ม', 'คิดตามโอกาสปิด'], rows: outlook.map((m) => [m.name, m.count, formatCurrency(m.open), formatCurrency(m.weighted)]) }}
            >
              <BarChart data={outlook} margin={{ top: 8, right: 4, left: 4, bottom: 0 }} barGap={2}>
                <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={axis} />
                <YAxis width={56} axisLine={false} tickLine={false} tick={axis} tickCount={5} tickFormatter={formatCurrency} domain={[0, niceMax]} />
                <Tooltip cursor={{ fill: 'rgb(var(--c-sunken))' }} content={<MonthTip lines={(p) => [['ดีล', String(p.count)], ['มูลค่าเต็ม', formatCurrency(p.open)], ['ตามโอกาสปิด', formatCurrency(p.weighted)]]} />} />
                <Bar dataKey="open" maxBarSize={24} fill={SOFT} radius={[4, 4, 0, 0]} isAnimationActive={false} />
                <Bar dataKey="weighted" maxBarSize={24} fill={BRAND} radius={[4, 4, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </SafeResponsiveContainer>
          </div>
          {(overdue.count > 0 || undated.count > 0) && (
            <p className="mt-3 text-[13px] text-ink-2">
              {overdue.count > 0 && (
                <button type="button" onClick={() => navigate('/pipeline?board=overdue')} className="link relative font-medium text-bad">
                  เลยวันปิดแล้ว {overdue.count} ดีล {formatCurrency(overdue.value)}
                </button>
              )}
              {overdue.count > 0 && undated.count > 0 && ' · '}
              {undated.count > 0 && `ไม่มีวันปิด ${undated.count} ดีล`}
            </p>
          )}
        </Panel>
      </div>

      <div className="grid items-start gap-x-14 gap-y-10 xl:grid-cols-2">
        <Panel title="ควรลงมือก่อน">
          {actions.length ? (
            <ul className="-my-1 divide-y divide-line">
              {actions.map((action) => {
                const [title, unit] = ACTIONS[action.id] || [action.title, ''];
                return (
                  <li key={action.id}>
                    <button
                      type="button"
                      onClick={() => navigate(`/pipeline${['rescue-risk', 'stale-pipeline'].includes(action.id) ? '?filter=at-risk' : ''}`)}
                      className="group flex w-full items-center gap-3 py-3 text-left"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium text-ink group-hover:underline">{title}</span>
                        <span className="block text-[13px] text-ink-3">
                          {action.id !== 'coverage-gap' && `${action.count} ดีล · `}{unit} {formatCurrency(action.impactValue)}
                        </span>
                      </span>
                      <ArrowRight size={16} className="text-ink-3 transition-transform group-hover:translate-x-0.5 group-hover:text-ink" />
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-[13px] text-ink-3">ไม่มีเรื่องเร่งด่วนจากข้อมูลตอนนี้</p>
          )}
        </Panel>
        <Advisor intelligence={intelligence} target={target} />
      </div>

      <Panel
        title="วันปิดที่ตั้งไว้เชื่อได้แค่ไหน"
        note="ดีลที่วางแผนปิดในเดือนนั้น สุดท้ายปิดได้เท่าไร"
        aside={<Legend items={[{ label: 'วางแผนไว้', color: SOFT }, { label: 'ปิดได้จากแผน', color: BRAND }]} />}
      >
        <div className="h-52">
          <SafeResponsiveContainer
            label="วันปิดที่ตั้งไว้เชื่อได้แค่ไหน"
            table={{ head: ['เดือน', 'วางแผนไว้', 'ปิดได้จากแผน'], rows: history.map((m) => [m.name, formatCurrency(m.planned), formatCurrency(m.plannedWon)]) }}
          >
            <BarChart data={history} margin={{ top: 8, right: 4, left: 4, bottom: 0 }} barGap={2}>
              <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
              <XAxis dataKey="name" axisLine={false} tickLine={false} tick={axis} />
              <YAxis width={56} axisLine={false} tickLine={false} tick={axis} tickCount={5} tickFormatter={formatCurrency} domain={[0, niceMax]} />
              <Tooltip
                cursor={{ fill: 'rgb(var(--c-sunken))' }}
                content={<MonthTip lines={(p) => [['วางแผนไว้', formatCurrency(p.planned)], ['ปิดได้จากแผน', formatCurrency(p.plannedWon)], ['คิดเป็น', p.planned ? `${Math.round((p.plannedWon / p.planned) * 100)}%` : '–']]} />}
              />
              <Bar dataKey="planned" maxBarSize={20} fill={SOFT} radius={[4, 4, 0, 0]} isAnimationActive={false} />
              <Bar dataKey="plannedWon" maxBarSize={20} fill={BRAND} radius={[4, 4, 0, 0]} isAnimationActive={false} />
            </BarChart>
          </SafeResponsiveContainer>
        </div>
      </Panel>
    </div>
  );
}
