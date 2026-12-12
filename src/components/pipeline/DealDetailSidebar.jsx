import { useState, useEffect, useCallback } from 'react';
import { STAGES } from '../../lib/constants';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Trash2, CheckCircle2, XCircle,
  Phone, Mail, FileText, Clock,
  Sparkles, Activity, Target, Zap,
  Loader2, Send, CalendarClock, ListTodo, AlertTriangle, Settings,
  Building2, User, TrendingUp, X, MessageSquare, Copy
} from 'lucide-react';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Textarea } from '../ui/Textarea';
import { cn } from '../../lib/utils';
import { containerVariants, cardVariants } from '../../lib/animations';
import { formatFullCurrency as formatCurrency } from '../../lib/formatters';
import { callGeminiAPI } from '../../services/ai';
import { useDealActivities, useAddActivity, useUpdateActivity } from '../../hooks/useActivities';
import { useEmailTemplates } from '../../hooks/useEmailTemplates';
import { useAddDeal } from '../../hooks/useDeals';
import ConfirmDialog from '../ui/ConfirmDialog';
import { Dialog, DialogContent } from '../ui/Dialog';
import { useSubscription } from '../../hooks/useSubscription';
import { useAppStore } from '../../store/useAppStore';

const STAGE_WORKFLOW = {
  lead: {
    label: 'ลูกค้าใหม่', color: 'bg-slate-50 border-slate-200', headerColor: 'text-slate-700',
    dot: 'bg-slate-400',
    steps: [
      { text: 'ติดต่อลูกค้าเพื่อแนะนำตัวและสอบถามความต้องการ', key: 'contact' },
      { text: 'ประเมิน Pain Point และ Budget เบื้องต้น', key: 'qualify' },
      { text: 'นัดประชุมหรือ Demo สินค้า', key: 'meeting' },
      { text: 'อัพเดท Next Step พร้อมวันที่', key: 'nextstep' },
    ],
    reminder: null,
  },
  contact: {
    label: 'นัดเจอ', color: 'bg-amber-50/50 border-amber-100', headerColor: 'text-amber-700',
    dot: 'bg-amber-500',
    steps: [
      { text: 'นำเสนอโซลูชันที่ตรงกับความต้องการ', key: 'present' },
      { text: 'ประเมินงบประมาณและผู้มีอำนาจตัดสินใจ', key: 'budget' },
      { text: 'ส่งข้อมูลผลิตภัณฑ์หรือ Case Study', key: 'info' },
      { text: 'นัดประชุมติดตามผลเพื่อเสนอราคา', key: 'followup' },
    ],
    reminder: null,
  },
  proposal: {
    label: 'เสนอราคา', color: 'bg-sky-50/50 border-sky-200', headerColor: 'text-sky-700',
    dot: 'bg-sky-500',
    steps: [
      { text: 'ส่งใบเสนอราคาครบถ้วนพร้อม spec', key: 'send' },
      { text: '⏰ 3 วัน — โทรติดตาม ถามว่ามีข้อสงสัยไหม', key: 'day3' },
      { text: '⏰ 5 วัน — เสนอ option เพิ่มเติม / ราคาพิเศษ', key: 'day5' },
      { text: '⏰ 7 วัน — ขอนัดประชุม ตีกลับ ก่อนหลุด!', key: 'day7' },
      { text: 'แก้ไขข้อกังวลและส่งใบเสนอราคาฉบับสุดท้าย', key: 'revise' },
    ],
    reminder: '⚠️ Proposal เกิน 7 วันไม่มีตอบรับ = เสี่ยงหลุดสูงมาก ต้องโทรจิกทันที',
  },
  negotiation: {
    label: 'กำลังปิด', color: 'bg-[#FEF9C3]/60 border-amber-200', headerColor: 'text-[#18181A]',
    dot: 'bg-[#FACC15]',
    steps: [
      { text: 'ยืนยันเงื่อนไขและราคาสุดท้ายกับผู้มีอำนาจ', key: 'confirm' },
      { text: 'ส่ง PO / Contract ให้ลูกค้าเซ็น', key: 'contract' },
      { text: '⏰ 3 วัน — ติดตามสถานะ PO / อนุมัติ', key: 'day3' },
      { text: '⏰ 5 วัน — ยกระดับ ติดต่อผู้บริหารโดยตรง', key: 'day5' },
      { text: 'ยืนยันวันส่งมอบและ milestone การชำระเงิน', key: 'delivery' },
    ],
    reminder: '🔥 ดีลในขั้น Negotiation ต้องปิดให้ได้ใน 14 วัน หากยาวกว่านั้นให้ escalate',
  },
  won: {
    label: 'ปิดได้', color: 'bg-emerald-50/50 border-emerald-200', headerColor: 'text-emerald-700',
    dot: 'bg-emerald-500',
    steps: [
      { text: 'ส่งใบแจ้งหนี้ (Invoice) และยืนยันการสั่งซื้อ', key: 'invoice' },
      { text: 'ติดตามการชำระเงินตามกำหนด', key: 'payment' },
      { text: 'ดูแลการส่งมอบสินค้า/บริการให้ครบ', key: 'delivery' },
      { text: 'ขอ Testimonial / Review จากลูกค้า', key: 'review' },
      { text: 'วางแผน Upsell / Renewal ครั้งถัดไป', key: 'upsell' },
    ],
    reminder: null,
  },
  lost: {
    label: 'ปิดไม่ได้', color: 'bg-rose-50/50 border-rose-100', headerColor: 'text-rose-700',
    dot: 'bg-rose-500',
    steps: [
      { text: 'บันทึกเหตุผลการแพ้อย่างละเอียด', key: 'reason' },
      { text: 'วิเคราะห์จุดอ่อน เช่น ราคา, คู่แข่ง, ความล่าช้า', key: 'analyze' },
      { text: 'ติดต่อลูกค้าเพื่อขอ feedback', key: 'feedback' },
      { text: 'ตั้ง Reminder ติดต่อใหม่ใน 3-6 เดือน', key: 'recontact' },
    ],
    reminder: null,
  },
};

const STAGE_BADGE = {
  lead:        { label: 'ลูกค้าใหม่',  cls: 'bg-slate-100 text-slate-700 border-slate-200' },
  contact:     { label: 'นัดเจอ',      cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  proposal:    { label: 'เสนอราคา',   cls: 'bg-sky-50 text-sky-700 border-sky-200' },
  negotiation: { label: 'กำลังปิด',   cls: 'bg-[#FEF9C3] text-[#18181A] border-amber-300' },
  won:         { label: '🎉 ปิดได้',   cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  lost:        { label: 'ปิดไม่ได้',  cls: 'bg-rose-50 text-rose-700 border-rose-200' },
};

const ACTIVITY_TYPES = [
  { id: 'call',    label: 'โทรหา',     icon: Phone,         color: 'bg-blue-50 text-blue-600 border-blue-200' },
  { id: 'email',   label: 'อีเมล',     icon: Mail,          color: 'bg-[#FEF9C3] text-[#18181A] border-amber-300' },
  { id: 'meeting', label: 'ประชุม',    icon: Clock,         color: 'bg-amber-50 text-amber-600 border-amber-200' },
  { id: 'note',    label: 'บันทึก',    icon: FileText,      color: 'bg-slate-50 text-slate-600 border-slate-200' },
  { id: 'task',    label: 'นัดติดตาม', icon: CalendarClock, color: 'bg-orange-50 text-orange-700 border-orange-200' },
  { id: 'whatsapp', label: 'WhatsApp', icon: MessageSquare, color: 'bg-emerald-50 text-emerald-600 border-emerald-200' },
];

function timeAgo(dateStr) {
  if (!dateStr) return '';
  const diff = (Date.now() - new Date(dateStr).getTime()) / 1000;
  if (diff < 60) return 'เมื่อกี้';
  if (diff < 3600) return `${Math.floor(diff / 60)} นาทีที่แล้ว`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} ชั่วโมงที่แล้ว`;
  return `${Math.floor(diff / 86400)} วันที่แล้ว`;
}

const todayLocalISO = () => {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
};

const addDaysLocalISO = (days) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
};

const NEXT_STEP_DATE_CHIPS = [
  { days: 1, label: 'พรุ่งนี้' },
  { days: 3, label: '3 วัน' },
  { days: 7, label: '1 สัปดาห์' },
  { days: 14, label: '2 สัปดาห์' },
];

const TABS = [
  { id: 'overview',    label: 'ภาพรวม',     icon: Target },
  { id: 'activities',  label: 'กิจกรรม',    icon: Activity },
  { id: 'playbook',    label: 'Checklist',  icon: ListTodo },
  { id: 'ai',          label: 'AI',          icon: Sparkles },
  { id: 'edit',        label: 'แก้ไข',      icon: Settings },
];

const CLONE_OMIT_FIELDS = new Set([
  'id', 'actual_close_date', 'created_at', 'updated_at', 'last_activity',
  '_agingDays', 'agingDays', 'focusScore', 'weightedValue', 'daysInactive',
  'daysUntilClose', 'isActive', 'isAtRisk', 'recommendedAction',
]);

export default function DealDetailSidebar({ isOpen, deal, onUpdate, onClose, onRequestDelete, onRequestCloseStage, onRequestCloneDeal }) {
  const { openPaywall } = useAppStore();
  const { shouldBlockBasic, isGuestAccount } = useSubscription();

  const [activeTab, setActiveTab] = useState('overview');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [aiAnalysis, setAiAnalysis] = useState(null);
  const [activeType, setActiveType] = useState('call');
  const [noteText, setNoteText] = useState('');
  const [followUpDate, setFollowUpDate] = useState(() => addDaysLocalISO(3));
  const [nextStepText, setNextStepText] = useState(deal?.next_step || '');
  const [closePreviousTasks, setClosePreviousTasks] = useState(true);
  const [isSavingNextStep, setIsSavingNextStep] = useState(false);
  const [showEmailTemplatesPanel, setShowEmailTemplatesPanel] = useState(false);
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [copiedTemplate, setCopiedTemplate] = useState(false);
  const [nextActionRecommendation, setNextActionRecommendation] = useState(null);
  const [loadingRecommendation, setLoadingRecommendation] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isDuplicating, setIsDuplicating] = useState(false);
  const [checkedItems, setCheckedItems] = useState(() => deal?.metadata?.checklist_progress || {});
  const [editingField, setEditingField] = useState(null);
  const [currentTime, setCurrentTime] = useState(null);

  useEffect(() => {
    if (isOpen) setCurrentTime(Date.now());
  }, [isOpen, deal?.id, deal?.last_activity]);

  const addDealMutation = useAddDeal();
  const [isCloning, setIsCloning] = useState(false);

  const handleCloneDeal = async () => {
    if (!deal || isCloning) return;
    setIsCloning(true);
    try {
      const rest = Object.fromEntries(
        Object.entries(deal).filter(([key]) => !CLONE_OMIT_FIELDS.has(key))
      );
      await addDealMutation.mutateAsync({
        ...rest,
        title: `${deal.title} (สำเนา)`,
        stage: ['won', 'lost'].includes(deal.stage) ? 'lead' : deal.stage,
      });
      if (onRequestCloneDeal) {
        onRequestCloneDeal();
      }
      onClose();
    } catch (err) {
      console.error('Clone failed:', err);
    } finally {
      setIsCloning(false);
    }
  };

  const { data: emailTemplates = [] } = useEmailTemplates();

  const { data: activities = [], isLoading: activitiesLoading } = useDealActivities(deal?.id);

  const handleFetchNextBestAction = useCallback(async () => {
    if (!deal) return;
    setLoadingRecommendation(true);
    try {
      const rawTs = deal.last_activity || deal.lastActivity || deal.updated_at || deal.updatedAt || deal.created_at || deal.createdAt;
      const parsedMs = rawTs ? new Date(rawTs).getTime() : Date.now();
      const daysInactive = Number.isFinite(parsedMs) ? Math.max(0, Math.floor((Date.now() - parsedMs) / 86_400_000)) : 0;
      const activityContext = (activities || []).slice(0, 3).map(a => `${a.type}: ${a.title}`).join(', ');
      
      const prompt = `จากดีล "${deal.title}" (มูลค่า ${deal.value} THB, สถานะ ${deal.stage}, ไม่ได้เคลื่อนไหวมา ${daysInactive} วัน, กิจกรรมล่าสุด: ${activityContext || 'ไม่มี'}) 
ช่วยแนะนำขั้นตอนถัดไป (Next Best Action) ที่สั้น กระชับ ตรงประเด็น (ไม่เกิน 1 ประโยค หรือ 25 คำ) ในภาษาไทย เพื่อปิดดีลหรือกระตุ้นดีลนี้`;
      
      const res = await callGeminiAPI(prompt);
      const text = res?.text || (typeof res === 'string' ? res : null);
      if (text) {
        setNextActionRecommendation(text);
      } else {
        setNextActionRecommendation('ไม่สามารถวิเคราะห์ได้ในขณะนี้');
      }
    } catch (error) {
      console.error('Failed to fetch next best action:', error);
      setNextActionRecommendation('เกิดข้อผิดพลาดในการวิเคราะห์');
    } finally {
      setLoadingRecommendation(false);
    }
  }, [deal, activities]);

  useEffect(() => {
    setNextActionRecommendation(null);
    setActiveTab('overview');
    setEditingField(null);
  }, [deal?.id, deal?.stage]);

  const [localEdit, setLocalEdit] = useState({
    title: '', company: '', value: '', probability: '', stage: 'lead',
    contact: '', contact_email: '', contact_phone: '', expected_close_date: '',
    actual_close_date: '',
    is_recurring: false,
    renewal_date: '',
  });

  const setField = (field, value) => setLocalEdit(p => ({ ...p, [field]: value }));
  const saveField = (field, raw) => {
    if (shouldBlockBasic) {
      openPaywall(isGuestAccount ? 'default' : 'trial_ended');
      setLocalEdit(p => ({ ...p, [field]: deal[field] || '' }));
      return;
    }
    const value = field === 'value' || field === 'probability' ? Number(raw) : raw;
    if (deal[field] != value) onUpdate(deal.id, { [field]: value });
  };

  const addActivityMutation = useAddActivity();
  const updateActivityMutation = useUpdateActivity();

  const pendingTasks = (activities || [])
    .filter(a => a.scheduled_at && !a.completed_at)
    .sort((a, b) => new Date(a.scheduled_at) - new Date(b.scheduled_at));
  const nextPendingTask = pendingTasks[0] || null;

  const parseAIResponse = (text) => {
    try {
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      return jsonMatch ? JSON.parse(jsonMatch[0]) : null;
    } catch { return null; }
  };

  const handleAIAnalysis = useCallback(async () => {
    if (!deal) return;
    setIsAnalyzing(true);

    if (isGuestAccount) {
      await new Promise(r => setTimeout(r, 1200));
      setAiAnalysis({
        win_likelihood: 85,
        risk_level: "low",
        strategy: "1. นำเสนอความคุ้มค่าของการลงทุน (ROI) ที่ชัดเจน\n2. เน้นย้ำเรื่องความปลอดภัยและมาตรฐานระดับสากล\n3. เสนอ Use case จริงที่คล้ายกับธุรกิจของลูกค้า",
        next_step: "จัดประชุมเจรจาต่อรองเงื่อนไขราคาสุดท้าย"
      });
      setIsAnalyzing(false);
      return;
    }

    const prompt = `Analyze this sales deal and provide a high-impact strategy.
    Deal: ${deal.title} at ${deal.company}
    Value: ${formatCurrency(deal.value)}
    Stage: ${deal.stage}
    Probability: ${deal.probability}%

    Return ONLY a JSON object:
    {
      "strategy": "3 bullet points of tactical advice in Thai",
      "risk_level": "low|medium|high",
      "next_step": "One clear action item in Thai",
      "win_likelihood": "0-100 percentage"
    }`;

    const result = await callGeminiAPI(prompt);
    if (result?.disabled) {
      setAiAnalysis({ disabled: true, strategy: "ฟีเจอร์ AI ปิดใช้งานชั่วคราว — จะกลับมาเร็วๆนี้", risk_level: "medium", next_step: "-", win_likelihood: 0 });
    } else if (result) {
      const parsed = parseAIResponse(result);
      if (parsed) setAiAnalysis(parsed);
    }
    setIsAnalyzing(false);
  }, [deal, isGuestAccount]);

  useEffect(() => {
    if (deal && deal.value >= 1000000 && !aiAnalysis) handleAIAnalysis();
  }, [deal, aiAnalysis, handleAIAnalysis]);

  useEffect(() => {
    setActiveTab('overview');
    setNoteText(''); setFollowUpDate(addDaysLocalISO(3));
    setNextStepText(deal?.next_step || ''); setClosePreviousTasks(true);
    setAiAnalysis(null); setShowEmailTemplatesPanel(false);
    setSelectedTemplateId(''); setCopiedTemplate(false);
    if (deal) {
      setLocalEdit({
        title: deal.title || '',
        company: deal.company || '',
        value: deal.value ?? '',
        probability: deal.probability ?? '',
        stage: deal.stage || 'lead',
        contact: deal.contact || '',
        contact_email: deal.contact_email || '',
        contact_phone: deal.contact_phone || '',
        expected_close_date: deal.expected_close_date ? deal.expected_close_date.slice(0, 10) : '',
        actual_close_date: deal.actual_close_date ? deal.actual_close_date.slice(0, 10) : '',
        is_recurring: !!deal.is_recurring,
        renewal_date: deal.renewal_date ? deal.renewal_date.slice(0, 10) : '',
      });
      setCheckedItems(deal.metadata?.checklist_progress || {});
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deal?.id, deal?.metadata?.checklist_progress]);

  // Save a dated next step: stores it on the deal (shown on the board card)
  // and creates a follow-up task so it lands in "สิ่งที่ต้องทำต่อ" on the due day.
  const handleSaveNextStep = async () => {
    if (shouldBlockBasic) {
      openPaywall(isGuestAccount ? 'default' : 'trial_ended');
      return;
    }
    const text = nextStepText.trim();
    if (!deal || !text || !followUpDate || isSavingNextStep) return;
    setIsSavingNextStep(true);
    try {
      const nowIso = new Date().toISOString();
      if (closePreviousTasks) {
        pendingTasks.forEach(task => {
          updateActivityMutation.mutate({ id: task.id, deal_id: deal.id, updates: { completed_at: nowIso } });
        });
      }
      await addActivityMutation.mutateAsync({
        deal_id: deal.id, type: 'task',
        title: text,
        description: null,
        scheduled_at: new Date(`${followUpDate}T09:00:00`).toISOString(),
      });
      onUpdate(deal.id, { next_step: text, last_activity: nowIso });
      setFollowUpDate(addDaysLocalISO(3));
    } catch (err) {
      console.error('Failed to save next step:', err);
    } finally {
      setIsSavingNextStep(false);
    }
  };

  const handleLogActivity = async () => {
    if (shouldBlockBasic) {
      openPaywall(isGuestAccount ? 'default' : 'trial_ended');
      return;
    }
    if (!deal) return;
    const typeConfig = ACTIVITY_TYPES.find(t => t.id === activeType);
    const title = noteText.trim() ? `${typeConfig.label}: ${noteText.trim()}` : typeConfig.label;
    await addActivityMutation.mutateAsync({
      deal_id: deal.id, type: activeType, title,
      description: noteText.trim() || null,
      completed_at: new Date().toISOString(),
    });
    setNoteText('');
    onUpdate(deal.id, { last_activity: new Date().toISOString() });
  };

  if (!deal) return null;

  const stageBadge = STAGE_BADGE[deal.stage] || STAGE_BADGE.lead;
  const wf = STAGE_WORKFLOW[deal.stage];

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(isOpen) => { if (!isOpen) onClose?.(); }}
      className="max-w-xl"
      placement="right"
    >
      <DialogContent showCloseButton={false} className="h-dvh max-h-none max-w-xl rounded-l-[28px] rounded-r-none border-l border-black/[0.06] bg-[#FAF9F5] p-0 shadow-[0_0_60px_rgba(0,0,0,0.42)] dark:border-white/[0.08] dark:bg-[#1A1B1F]">
        <div className="flex h-full flex-col overflow-hidden">
            {/* ─── HEADER ─── */}
            <div className={cn(
              'relative shrink-0 px-6 pt-6 pb-6 border-b border-black/[0.06] dark:border-white/[0.08] overflow-hidden',
              deal.stage === 'lead' ? 'bg-gradient-to-br from-slate-50 via-[#FAF9F5] to-slate-100/50 dark:from-white/[0.04] dark:to-transparent' :
              deal.stage === 'contact' ? 'bg-gradient-to-br from-amber-50 via-orange-50/20 to-amber-100/40 dark:from-amber-950/30 dark:to-transparent' :
              deal.stage === 'proposal' ? 'bg-gradient-to-br from-sky-50 via-blue-50/20 to-sky-50/40 dark:from-sky-950/30 dark:to-transparent' :
              deal.stage === 'negotiation' ? 'bg-gradient-to-br from-[#FEF9C3]/60 via-amber-50/30 to-amber-100/40 dark:from-[#FACC15]/15 dark:to-transparent' :
              deal.stage === 'won' ? 'bg-gradient-to-br from-emerald-50 via-emerald-50/20 to-emerald-100/40 dark:from-emerald-950/30 dark:to-transparent' :
              deal.stage === 'lost' ? 'bg-gradient-to-br from-rose-50 via-red-50/20 to-rose-100/40 dark:from-rose-950/30 dark:to-transparent' :
              'bg-[#FAF9F5] dark:bg-[#1A1B1F]'
            )}>
              {/* Decorative gradient orb */}
              <div className={cn(
                "absolute -top-24 -right-24 w-64 h-64 rounded-full blur-3xl opacity-40 dark:opacity-20 pointer-events-none",
                deal.stage === 'lead' ? 'bg-slate-300' :
                deal.stage === 'contact' ? 'bg-amber-300' :
                deal.stage === 'proposal' ? 'bg-sky-300' :
                deal.stage === 'negotiation' ? 'bg-amber-300' :
                deal.stage === 'won' ? 'bg-emerald-300' :
                deal.stage === 'lost' ? 'bg-rose-300' : 'bg-slate-200'
              )} />
              
              {/* Top bar */}
              <div className="relative z-10 flex items-start justify-between gap-3 mb-5">
                <div className="flex items-center gap-2 min-w-0">
                  <span className={cn('inline-flex items-center px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider border shrink-0 shadow-sm backdrop-blur-md bg-white/60 dark:bg-white/10 dark:border-white/10', stageBadge.cls)}>
                    {stageBadge.label}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={handleCloneDeal}
                    disabled={isCloning}
                    title="โคลนดีลนี้"
                    className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-[#18181A] dark:hover:text-[#FACC15] hover:bg-white/80 dark:hover:bg-white/10 transition-all shrink-0 bg-white/40 dark:bg-white/5 backdrop-blur-sm shadow-sm border border-white/50 dark:border-white/10"
                  >
                    {isCloning ? <Loader2 size={14} className="animate-spin" /> : <Copy size={14} />}
                  </button>
                  <button
                    onClick={onClose}
                    className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-white/80 dark:hover:bg-white/10 transition-all shrink-0 bg-white/40 dark:bg-white/5 backdrop-blur-sm shadow-sm border border-white/50 dark:border-white/10"
                  >
                    <X size={18} />
                  </button>
                </div>
              </div>

              {/* Deal name + company */}
              <div className="relative z-10 space-y-1.5 mb-5">
                <h2 className="text-2xl font-black text-slate-900 dark:text-white leading-tight line-clamp-2 drop-shadow-sm">{deal.title}</h2>
                <div className="flex items-center gap-1.5 text-sm text-slate-600 dark:text-slate-300 font-semibold bg-white/40 dark:bg-white/5 w-fit px-2.5 py-1 rounded-lg backdrop-blur-sm border border-white/60 dark:border-white/10 shadow-[0_2px_10px_rgba(0,0,0,0.02)]">
                  <Building2 size={14} className="text-slate-500 dark:text-slate-400" />
                  <span>{deal.company || '—'}</span>
                  {deal.contact && (
                    <>
                      <span className="text-slate-300 dark:text-slate-600 mx-0.5">•</span>
                      <User size={14} className="text-slate-500 dark:text-slate-400" />
                      <span>{deal.contact}</span>
                    </>
                  )}
                </div>
              </div>

              {/* KPI row */}
              <motion.div variants={containerVariants} initial="hidden" animate="visible" className="grid grid-cols-3 gap-3 relative z-10">
                {/* Value */}
                <motion.div variants={cardVariants} whileHover={{ scale: 1.02 }} className="bg-white/60 dark:bg-white/[0.04] backdrop-blur-md rounded-2xl p-3.5 border border-white/60 dark:border-white/10 shadow-sm transition-all hover:bg-white/80 dark:hover:bg-white/[0.08]">
                  <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-1">มูลค่า</p>
                  <div className="mt-0.5">
                    {editingField === 'value' ? (
                      <input
                        type="number"
                        autoFocus
                        defaultValue={deal.value}
                        className="text-lg font-black w-full border-b-2 border-[#FACC15] bg-transparent outline-none text-slate-900 dark:text-white"
                        onBlur={(e) => {
                          const val = parseFloat(e.target.value);
                          if (!isNaN(val) && val !== deal.value) {
                            onUpdate(deal.id, { value: val });
                          }
                          setEditingField(null);
                        }}
                        onKeyDown={(e) => { if (e.key === 'Enter') e.target.blur(); if (e.key === 'Escape') setEditingField(null); }}
                      />
                    ) : (
                      <p
                        className="text-lg font-black text-slate-900 dark:text-white tabular-nums leading-tight cursor-pointer hover:text-amber-700 dark:hover:text-[#FACC15] transition-colors group flex items-center gap-1"
                        onClick={() => setEditingField('value')}
                        title="คลิกเพื่อแก้ไข"
                      >
                        {formatCurrency(deal.value)}
                        <span className="opacity-0 group-hover:opacity-100 text-xs text-amber-500">✏️</span>
                      </p>
                    )}
                  </div>
                </motion.div>

                {/* Probability */}
                <motion.div variants={cardVariants} whileHover={{ scale: 1.02 }} className="bg-white/60 dark:bg-white/[0.04] backdrop-blur-md rounded-2xl p-3.5 border border-white/60 dark:border-white/10 shadow-sm transition-all hover:bg-white/80 dark:hover:bg-white/[0.08]">
                  <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-1">โอกาส</p>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    {editingField === 'probability' ? (
                      <input
                        type="number"
                        autoFocus
                        defaultValue={deal.probability}
                        min="0"
                        max="100"
                        className="text-lg font-black w-full border-b-2 border-[#FACC15] bg-transparent outline-none text-slate-900 dark:text-white"
                        onBlur={(e) => {
                          const val = parseFloat(e.target.value);
                          if (!isNaN(val) && val !== deal.probability && val >= 0 && val <= 100) {
                            onUpdate(deal.id, { probability: val });
                          }
                          setEditingField(null);
                        }}
                        onKeyDown={(e) => { if (e.key === 'Enter') e.target.blur(); if (e.key === 'Escape') setEditingField(null); }}
                      />
                    ) : (
                      <p
                        className="text-lg font-black text-slate-900 dark:text-white tabular-nums leading-tight cursor-pointer hover:text-amber-700 dark:hover:text-[#FACC15] transition-colors group flex items-center gap-1"
                        onClick={() => setEditingField('probability')}
                        title="คลิกเพื่อแก้ไข"
                      >
                        {deal.probability}%
                        <span className="opacity-0 group-hover:opacity-100 text-xs text-amber-500">✏️</span>
                      </p>
                    )}
                  </div>
                  <div className="mt-2 h-1.5 bg-slate-200/50 dark:bg-white/10 rounded-full overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${deal.probability}%` }}
                      className={cn('h-full rounded-full shadow-sm',
                        deal.probability >= 70 ? 'bg-emerald-500' :
                        deal.probability >= 40 ? 'bg-[#FACC15]' : 'bg-amber-500'
                      )}
                    />
                  </div>
                </motion.div>
                {/* Expected Close Date */}
                <motion.div variants={cardVariants} whileHover={{ scale: 1.02 }} className="bg-white/60 dark:bg-white/[0.04] backdrop-blur-md rounded-2xl p-3.5 border border-white/60 dark:border-white/10 shadow-sm transition-all hover:bg-white/80 dark:hover:bg-white/[0.08]">
                  <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-1">คาดว่าจะปิด</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    {editingField === 'expected_close_date' ? (
                      <input
                        type="date"
                        autoFocus
                        defaultValue={deal.expected_close_date ? deal.expected_close_date.slice(0, 10) : ''}
                        className="text-sm font-bold w-full border-b-2 border-[#FACC15] bg-transparent outline-none text-slate-900 dark:text-white"
                        onBlur={(e) => {
                          const val = e.target.value;
                          if (val !== (deal.expected_close_date ? deal.expected_close_date.slice(0, 10) : '')) {
                            onUpdate(deal.id, { expected_close_date: val || null });
                          }
                          setEditingField(null);
                        }}
                        onKeyDown={(e) => { if (e.key === 'Enter') e.target.blur(); if (e.key === 'Escape') setEditingField(null); }}
                      />
                    ) : (
                      <p
                        className="text-sm font-bold text-slate-800 dark:text-slate-200 truncate cursor-pointer hover:text-amber-700 dark:hover:text-[#FACC15] transition-colors group flex items-center gap-1"
                        onClick={() => setEditingField('expected_close_date')}
                        title="คลิกเพื่อแก้ไข"
                      >
                        {deal.expected_close_date ? new Date(deal.expected_close_date).toLocaleDateString('th-TH', { year: 'numeric', month: 'short', day: 'numeric' }) : '-'}
                        <span className="opacity-0 group-hover:opacity-100 text-xs text-amber-500">✏️</span>
                      </p>
                    )}
                  </div>
                </motion.div>
              </motion.div>

              <div className="relative z-10 flex gap-2 mt-5">
                <Button
                  className="flex-1 h-11 rounded-xl text-sm font-bold bg-emerald-600 hover:bg-emerald-700 text-white border-0 shadow-lg shadow-emerald-500/30 flex items-center justify-center gap-1.5 transition-all hover:-translate-y-0.5"
                  onClick={() => shouldBlockBasic ? openPaywall(isGuestAccount ? 'default' : 'trial_ended') : onRequestCloseStage?.('won')}
                  disabled={deal.stage === 'won'}
                >
                  <CheckCircle2 size={16} /> ปิดได้!
                </Button>
                <Button
                  variant="outline"
                  className="flex-1 h-11 rounded-xl text-sm font-bold border-white/60 bg-white/60 backdrop-blur-sm text-rose-600 hover:bg-rose-50 hover:border-rose-200 flex items-center justify-center gap-1.5 shadow-sm transition-all hover:-translate-y-0.5"
                  onClick={() => shouldBlockBasic ? openPaywall(isGuestAccount ? 'default' : 'trial_ended') : onRequestCloseStage?.('lost')}
                  disabled={deal.stage === 'lost'}
                >
                  <XCircle size={16} /> ปิดไม่ได้
                </Button>
                <button
                  onClick={async () => {
                    if (shouldBlockBasic) {
                      openPaywall(isGuestAccount ? 'default' : 'trial_ended');
                      return;
                    }
                    setIsDuplicating(true);
                    try {
                      // Clone basic deal data
                      const clonedData = {
                        title: `${deal.title} (Copy)`,
                        company: deal.company,
                        value: deal.value,
                        stage: deal.stage,
                        probability: deal.probability,
                        expected_close_date: deal.expected_close_date,
                        contact: deal.contact,
                        contact_email: deal.contact_email,
                        contact_phone: deal.contact_phone,
                        customer_id: deal.customer_id
                      };
                      
                      // Using onUpdate pattern but we need to insert.
                      // This requires a new prop onRequestClone?. We will just call it.
                      if (onRequestCloneDeal) {
                        await onRequestCloneDeal(clonedData);
                        onClose();
                      } else {
                        console.warn("Clone function not available yet.");
                      }
                    } finally {
                      setIsDuplicating(false);
                    }
                  }}
                  disabled={isDuplicating}
                  aria-label="ทำสำเนาดีล"
                  className="w-11 h-11 rounded-xl bg-white/60 backdrop-blur-sm border border-white/60 text-slate-400 hover:bg-[#222326] dark:hover:bg-[#FACC15] hover:text-white dark:hover:text-[#18181A] hover:border-transparent transition-all flex items-center justify-center shrink-0 shadow-sm"
                  title="Duplicate Deal"
                >
                  <Sparkles size={18} />
                </button>
                <button
                  onClick={() => shouldBlockBasic ? openPaywall(isGuestAccount ? 'default' : 'trial_ended') : setShowDeleteConfirm(true)}
                  aria-label="ลบดีล"
                  className="w-11 h-11 rounded-xl bg-white/60 backdrop-blur-sm border border-white/60 text-slate-400 hover:bg-rose-500 hover:text-white hover:border-rose-500 transition-all flex items-center justify-center shrink-0 shadow-sm"
                >
                  <Trash2 size={18} />
                </button>
              </div>
            </div>

            {/* ─── TAB BAR ─── */}
            <div className="shrink-0 flex border-b border-black/[0.06] dark:border-white/[0.08] bg-[#FAF9F5] dark:bg-[#1A1B1F] overflow-x-auto no-scrollbar">
              {TABS.map(tab => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    role="tab"
                    aria-selected={isActive}
                    className={cn(
                      'flex items-center gap-1.5 px-5 py-3.5 text-xs font-semibold whitespace-nowrap border-b-2 transition-all relative',
                      isActive
                        ? 'border-[#FACC15] text-[#18181A] dark:text-[#FACC15] bg-gradient-to-t from-amber-50/60 dark:from-amber-400/15 to-transparent'
                        : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-50/50 dark:hover:bg-white/5'
                    )}
                  >
                    <Icon size={13} className={isActive ? 'text-amber-600 dark:text-[#FACC15]' : 'text-slate-400 dark:text-slate-500'} />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* ─── CONTENT ─── */}
            <div className="flex-1 overflow-y-auto">
              <AnimatePresence mode="wait">

                {/* ── OVERVIEW TAB ── */}
                {activeTab === 'overview' && (
                  <motion.div key="overview" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }} className="p-6 space-y-5">
                    {/* Next step — the one thing to do next on this deal, with a date */}
                    {!['won', 'lost'].includes(deal.stage) && (() => {
                      const dueTs = nextPendingTask ? new Date(nextPendingTask.scheduled_at).getTime() : null;
                      const endOfToday = new Date(); endOfToday.setHours(23, 59, 59, 999);
                      const isDue = dueTs !== null && dueTs <= endOfToday.getTime();
                      const canSave = !!nextStepText.trim() && !!followUpDate && !isSavingNextStep;
                      return (
                        <div className="rounded-2xl bg-white/80 dark:bg-white/[0.04] border border-black/[0.08] dark:border-white/10 p-4 space-y-3 shadow-sm">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <CalendarClock size={14} className="text-[#18181A] dark:text-[#FACC15]" />
                              <p className="text-xs font-black uppercase tracking-widest text-[#18181A] dark:text-white">ขั้นตอนถัดไป</p>
                            </div>
                            {nextPendingTask && (
                              <span className={cn(
                                'text-[10px] font-bold px-2 py-0.5 rounded-full',
                                isDue ? 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300' : 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300'
                              )}>
                                {isDue ? 'ถึงกำหนดแล้ว · ' : 'นัด '}
                                {new Date(nextPendingTask.scheduled_at).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' })}
                              </span>
                            )}
                          </div>
                          {deal.next_step ? (
                            <p className="text-sm font-bold text-[#18181A] dark:text-white leading-snug">{deal.next_step}</p>
                          ) : (
                            <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">ดีลนี้ยังไม่มีขั้นตอนถัดไป ใส่สิ่งที่จะทำพร้อมวัน แล้วระบบจะเตือนในหน้าแรก</p>
                          )}
                          <Input
                            placeholder="เช่น โทรถามผลอนุมัติ PO กับคุณสมชาย"
                            value={nextStepText}
                            onChange={e => setNextStepText(e.target.value)}
                            onKeyDown={e => { if (e.key === 'Enter' && canSave) handleSaveNextStep(); }}
                            className="h-10 rounded-xl bg-white dark:bg-white/[0.05] border-slate-200 dark:border-white/10 text-sm"
                          />
                          <div className="flex flex-wrap items-center gap-1.5">
                            {NEXT_STEP_DATE_CHIPS.map(chip => {
                              const value = addDaysLocalISO(chip.days);
                              const active = followUpDate === value;
                              return (
                                <button
                                  key={chip.days}
                                  type="button"
                                  onClick={() => setFollowUpDate(value)}
                                  aria-pressed={active}
                                  className={cn(
                                    'h-8 px-3 rounded-full text-xs font-bold border transition-colors',
                                    active
                                      ? 'bg-[#222326] text-white border-transparent dark:bg-[#FACC15] dark:text-[#18181A]'
                                      : 'bg-white dark:bg-white/[0.05] text-slate-600 dark:text-slate-300 border-black/[0.08] dark:border-white/10 hover:border-black/20'
                                  )}
                                >
                                  {chip.label}
                                </button>
                              );
                            })}
                            <input
                              type="date"
                              min={todayLocalISO()}
                              value={followUpDate}
                              onChange={e => setFollowUpDate(e.target.value)}
                              aria-label="เลือกวันที่ทำขั้นตอนถัดไป"
                              className="h-8 px-2 rounded-full bg-white dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/10 text-xs font-semibold text-slate-700 dark:text-slate-200 outline-none focus:border-amber-400"
                            />
                          </div>
                          {pendingTasks.length > 0 && (
                            <label className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400 cursor-pointer select-none">
                              <input
                                type="checkbox"
                                checked={closePreviousTasks}
                                onChange={e => setClosePreviousTasks(e.target.checked)}
                                className="accent-[#222326] dark:accent-[#FACC15]"
                              />
                              ทำเครื่องหมายว่านัดเดิมเสร็จแล้ว ({pendingTasks.length} รายการ)
                            </label>
                          )}
                          <Button
                            onClick={handleSaveNextStep}
                            disabled={!canSave}
                            className="w-full h-10 rounded-full bg-[#222326] hover:bg-[#111214] dark:bg-[#FACC15] dark:hover:bg-[#EAB308] text-white dark:text-[#18181A] text-xs font-bold border-0 shadow-sm disabled:opacity-50"
                          >
                            {isSavingNextStep ? <Loader2 size={13} className="mr-1.5 animate-spin" /> : <ListTodo size={13} className="mr-1.5" />}
                            บันทึกขั้นตอนถัดไป
                          </Button>
                        </div>
                      );
                    })()}

                    {/* Contact actions */}
                    {(deal.contact_email || deal.contact_phone) && (
                      <div className="space-y-3">
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">ติดต่อลูกค้า</p>
                        <div className="grid grid-cols-2 gap-2">
                          {deal.contact_phone && (
                            <a
                              href={`tel:${deal.contact_phone}`}
                              onClick={(e) => {
                                if (shouldBlockBasic) {
                                  e.preventDefault();
                                  openPaywall(isGuestAccount ? 'default' : 'trial_ended');
                                } else {
                                  addActivityMutation.mutate({ deal_id: deal.id, type: 'call', title: `โทรหา ${deal.contact || deal.contact_phone}`, completed_at: new Date().toISOString() });
                                  onUpdate(deal.id, { last_activity: new Date().toISOString() });
                                }
                              }}
                              className="flex items-center justify-center gap-2 h-11 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 text-sm font-semibold transition-colors border border-blue-100"
                            >
                              <Phone size={14} /> {deal.contact_phone}
                            </a>
                          )}
                          {deal.contact_email && (
                            <button
                              type="button"
                              onClick={() => setShowEmailTemplatesPanel(v => !v)}
                              className={cn(
                                'flex items-center justify-center gap-2 h-11 rounded-xl text-sm font-semibold transition-all border',
                                showEmailTemplatesPanel
                                  ? 'bg-[#222326] dark:bg-[#FACC15] text-white dark:text-[#18181A] border-transparent shadow-md shadow-black/15'
                                  : 'bg-[#FEF9C3]/70 hover:bg-[#FEF9C3] dark:bg-[#FACC15]/15 dark:hover:bg-[#FACC15]/25 text-[#18181A] dark:text-[#FACC15] border-amber-300/60 dark:border-[#FACC15]/30'
                              )}
                            >
                              <Mail size={14} /> ส่งอีเมล
                            </button>
                          )}
                        </div>

                        {/* Email template panel */}
                        <AnimatePresence>
                          {showEmailTemplatesPanel && deal.contact_email && (
                            <motion.div
                              initial={{ opacity: 0, height: 0 }}
                              animate={{ opacity: 1, height: 'auto' }}
                              exit={{ opacity: 0, height: 0 }}
                              className="bg-[#FEF9C3]/40 dark:bg-[#FACC15]/10 border border-amber-200/70 dark:border-[#FACC15]/20 rounded-2xl p-4 space-y-3 overflow-hidden"
                            >
                              <div className="flex items-center justify-between">
                                <h4 className="text-xs font-black uppercase tracking-wider text-[#18181A] dark:text-[#FACC15]">ส่งอีเมลด้วย Template</h4>
                                <button onClick={() => { setShowEmailTemplatesPanel(false); setSelectedTemplateId(''); }} className="text-slate-400 hover:text-slate-600 text-xs font-semibold">ปิด</button>
                              </div>
                              <select
                                value={selectedTemplateId}
                                onChange={e => setSelectedTemplateId(e.target.value)}
                                className="w-full h-10 rounded-xl bg-white dark:bg-[#1D1E22] border border-black/[0.08] dark:border-white/10 px-3 text-sm font-semibold text-[#18181A] dark:text-white outline-none focus:border-[#222326] dark:focus:border-[#FACC15]"
                              >
                                <option value="">— เลือกเทมเพลต —</option>
                                {emailTemplates.map(t => (
                                  <option key={t.id} value={t.id}>{t.name} ({t.category || 'อื่นๆ'})</option>
                                ))}
                              </select>

                              {selectedTemplateId && (() => {
                                const template = emailTemplates.find(t => t.id === selectedTemplateId);
                                if (!template) return null;
                                const fmt = (text) => !text ? '' : text
                                  .replace(/\{\{name\}\}/g, deal.contact || 'ลูกค้า')
                                  .replace(/\{\{company\}\}/g, deal.company || 'บริษัท')
                                  .replace(/\{\{value\}\}/g, new Intl.NumberFormat('th-TH', { style: 'currency', currency: 'THB', maximumFractionDigits: 0 }).format(Number(deal.value) || 0));
                                const subject = fmt(template.subject || deal.title || 'ติดต่อผู้ประสานงาน');
                                const body = fmt(template.body || '');
                                return (
                                  <div className="space-y-2 bg-white p-3 rounded-xl border border-slate-100">
                                    <p className="text-[10px] font-bold text-slate-400 uppercase">Subject: <span className="text-slate-800 normal-case font-bold text-xs">{subject}</span></p>
                                    <pre className="text-xs text-slate-600 font-sans whitespace-pre-wrap leading-relaxed max-h-32 overflow-y-auto bg-slate-50 p-2.5 rounded-lg border border-slate-100">{body}</pre>
                                    <div className="flex gap-2">
                                      <button onClick={() => {
                                        if (shouldBlockBasic) {
                                          openPaywall(isGuestAccount ? 'default' : 'trial_ended');
                                          return;
                                        }
                                        navigator.clipboard.writeText(body);
                                        setCopiedTemplate(true);
                                        setTimeout(() => setCopiedTemplate(false), 2000);
                                        addActivityMutation.mutate({ deal_id: deal.id, type: 'note', title: `คัดลอกอีเมล: ${template.name}`, completed_at: new Date().toISOString() });
                                        onUpdate(deal.id, { last_activity: new Date().toISOString() });
                                      }}
                                        className="flex-1 h-9 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-all flex items-center justify-center gap-1.5">
                                        {copiedTemplate ? <CheckCircle2 size={13} className="text-emerald-600" /> : <FileText size={13} />}
                                        {copiedTemplate ? 'คัดลอกแล้ว!' : 'คัดลอก'}
                                      </button>
                                      <button onClick={() => {
                                        if (shouldBlockBasic) {
                                          openPaywall(isGuestAccount ? 'default' : 'trial_ended');
                                          return;
                                        }
                                        window.open(`mailto:${deal.contact_email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`, '_blank');
                                        onUpdate(deal.id, { last_activity: new Date().toISOString() });
                                      }}
                                        className="flex-1 h-9 rounded-full bg-[#222326] hover:bg-[#111214] dark:bg-[#FACC15] dark:hover:bg-[#EAB308] text-white dark:text-[#18181A] text-xs font-bold transition-all flex items-center justify-center gap-1.5">
                                        <Send size={13} /> เปิดแอปเมล
                                      </button>
                                    </div>
                                  </div>
                                );
                              })()}
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    )}

                    {/* AI Next Best Action Suggestion */}
                    {!['won', 'lost'].includes(deal.stage) && (
                      <div className="bg-[#FEF9C3]/55 dark:bg-[#FACC15]/10 border border-amber-300/60 dark:border-[#FACC15]/25 rounded-2xl p-4 space-y-2.5 shadow-sm">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1.5">
                            <Sparkles size={14} className="text-[#18181A] dark:text-[#FACC15] animate-pulse" />
                            <span className="text-xs font-black uppercase tracking-widest text-[#18181A] dark:text-[#FACC15]">แนะนำขั้นตอนถัดไป (AI)</span>
                          </div>
                          <button
                            type="button"
                            onClick={handleFetchNextBestAction}
                            disabled={loadingRecommendation}
                            className="text-[10px] font-bold text-[#18181A] dark:text-[#FACC15] hover:opacity-75 transition-colors"
                          >
                            {loadingRecommendation ? 'กำลังวิเคราะห์...' : 'รีเฟรช 🔄'}
                          </button>
                        </div>
                        {loadingRecommendation ? (
                          <div className="flex items-center gap-2 py-1.5 text-xs text-slate-400 font-semibold">
                            <Loader2 size={12} className="animate-spin text-[#222326] dark:text-[#FACC15]" />
                            <span>กำลังให้ AI ประเมินการกระทำที่ดีที่สุด...</span>
                          </div>
                        ) : nextActionRecommendation ? (
                          <div className="space-y-2">
                            <p className="text-xs font-bold text-[#18181A] dark:text-slate-200 leading-relaxed bg-white/80 dark:bg-white/[0.06] p-2.5 rounded-xl border border-amber-200/50 dark:border-white/10">
                              {nextActionRecommendation}
                            </p>
                            <button
                              type="button"
                              onClick={() => setNextStepText(nextActionRecommendation)}
                              className="text-[11px] font-bold text-[#18181A] dark:text-[#FACC15] hover:underline"
                            >
                              ใช้เป็นขั้นตอนถัดไป ↑
                            </button>
                          </div>
                        ) : (
                          <div className="text-center py-2">
                            <button
                              type="button"
                              onClick={handleFetchNextBestAction}
                              className="text-xs font-bold text-[#18181A] dark:text-[#FACC15] hover:bg-[#FEF9C3] dark:hover:bg-[#FACC15]/20 px-3.5 py-1.5 rounded-full border border-dashed border-amber-400/70 bg-white dark:bg-white/[0.06]"
                            >
                              วิเคราะห์ Next Best Action ✨
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Custom Fields */}
                    {(() => {
                      const defs = (() => { try { return JSON.parse(localStorage.getItem('crm_custom_fields') || '[]'); } catch { return []; } })();
                      if (!defs.length) return null;
                      return (
                        <div className="border-t border-slate-100 pt-4 space-y-3">
                          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Custom Fields</p>
                          {defs.map(field => (
                            <div key={field.key} className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-slate-500 shrink-0">{field.label}</span>
                              <span
                                className="text-sm font-bold text-[#18181A] dark:text-slate-200 text-right cursor-pointer hover:text-amber-700 dark:hover:text-[#FACC15] transition-colors"
                                onClick={() => {
                                  const val = prompt(`แก้ไข ${field.label}:`, deal?.metadata?.custom_fields?.[field.key] || '');
                                  if (val !== null && onUpdate) {
                                    onUpdate(deal.id, {
                                      metadata: {
                                        ...(deal.metadata || {}),
                                        custom_fields: { ...(deal.metadata?.custom_fields || {}), [field.key]: val },
                                      },
                                    });
                                  }
                                }}
                              >
                                {deal?.metadata?.custom_fields?.[field.key] || <span className="text-slate-300 text-xs italic">คลิกเพื่อใส่ข้อมูล</span>}
                              </span>
                            </div>
                          ))}
                        </div>
                      );
                    })()}

                  </motion.div>
                )}

                {/* ── ACTIVITIES TAB ── */}
                {activeTab === 'activities' && (
                  <motion.div key="activities" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }} className="p-6 space-y-6">
                    {/* Log activity box */}
                    <div className="bg-white/80 dark:bg-white/[0.04] rounded-2xl border border-black/[0.06] dark:border-white/10 p-4 space-y-3">
                      <div className="flex items-center gap-2">
                        <Activity size={13} className="text-[#222326] dark:text-[#FACC15]" />
                        <p className="text-[10px] font-black uppercase tracking-wider text-[#18181A] dark:text-white">บันทึกกิจกรรม</p>
                      </div>
                      <div className="flex gap-1.5 flex-wrap">
                        {ACTIVITY_TYPES.filter(t => t.id !== 'task').map(t => {
                          const Icon = t.icon;
                          return (
                            <button key={t.id} type="button" onClick={() => setActiveType(t.id)}
                              className={cn('flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all',
                                activeType === t.id ? t.color : 'bg-white dark:bg-white/[0.05] border-black/[0.08] dark:border-white/10 text-slate-500 dark:text-slate-300 hover:border-black/20'
                              )}>
                              <Icon size={12} /> {t.label}
                            </button>
                          );
                        })}
                      </div>
                      <Textarea
                        placeholder="บันทึกรายละเอียด..."
                        value={noteText} onChange={e => setNoteText(e.target.value)}
                        className="rounded-xl bg-white dark:bg-white/[0.05] border-black/[0.08] dark:border-white/10 resize-none min-h-[80px] text-sm text-[#18181A] dark:text-white focus:border-[#222326] dark:focus:border-[#FACC15]"
                      />
                      <Button
                        onClick={handleLogActivity} disabled={addActivityMutation.isPending}
                        className="w-full h-10 rounded-full bg-[#222326] hover:bg-[#111214] dark:bg-[#FACC15] dark:hover:bg-[#EAB308] text-white dark:text-[#18181A] text-sm font-bold flex items-center justify-center gap-2 border-0 shadow-md shadow-black/15"
                      >
                        {addActivityMutation.isPending ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                        บันทึก Activity
                      </Button>
                    </div>

                    {/* Timeline */}
                    <div className="space-y-3">
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                        ประวัติ ({activities.length})
                      </p>
                      {activitiesLoading ? (
                        <div className="flex justify-center py-8"><Loader2 size={20} className="animate-spin text-slate-300" /></div>
                      ) : activities.length === 0 ? (
                        <div className="text-center py-10 text-slate-300">
                          <Activity size={32} className="mx-auto mb-3 opacity-40" />
                          <p className="text-sm font-medium text-slate-400">ยังไม่มีประวัติกิจกรรม</p>
                        </div>
                      ) : (
                        <div className="relative space-y-3 pl-8">
                          <div className="absolute left-3 top-0 bottom-0 w-px bg-slate-100" />
                          {activities.map((act, i) => {
                            const typeConfig = ACTIVITY_TYPES.find(t => t.id === act.type) || ACTIVITY_TYPES[3];
                            const Icon = typeConfig.icon;
                            return (
                              <motion.div key={act.id} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: Math.min(i * 0.04, 0.2) }} className="relative">
                                <div className={cn('absolute -left-5 w-7 h-7 rounded-full border flex items-center justify-center shrink-0 z-10 bg-white', typeConfig.color)}>
                                  <Icon size={12} />
                                </div>
                                <div className="bg-white rounded-xl border border-slate-100 p-3 shadow-sm">
                                  <div className="flex items-start justify-between gap-2">
                                    <p className="text-sm font-semibold text-slate-800 leading-tight">{act.title}</p>
                                    {act.scheduled_at && !act.completed_at && (
                                      <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-amber-100 text-amber-700 shrink-0">รอดำเนินการ</span>
                                    )}
                                  </div>
                                  {act.description && <p className="text-xs text-slate-500 mt-1 leading-relaxed">{act.description}</p>}
                                  <p className="text-[10px] text-slate-400 mt-1.5">
                                    {act.scheduled_at && !act.completed_at
                                      ? `นัด ${new Date(act.scheduled_at).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' })}`
                                      : timeAgo(act.created_at)}
                                  </p>
                                </div>
                              </motion.div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}

                {/* ── PLAYBOOK TAB ── */}
                {activeTab === 'playbook' && (
                  <motion.div key="playbook" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }} className="p-6 space-y-5">
                    {wf && (
                      <div className={cn('space-y-6 p-6 rounded-3xl border shadow-sm', wf.color)}>
                        <div className="flex items-center gap-2 mb-2">
                          <div className={cn("p-1.5 rounded-lg bg-white/60 shadow-sm border border-white", wf.headerColor)}>
                            <ListTodo size={16} />
                          </div>
                          <h3 className={cn('text-sm font-black uppercase tracking-widest', wf.headerColor)}>
                            ขั้นตอน: {wf.label}
                          </h3>
                        </div>
                        <div className="relative space-y-4 pl-2">
                          <div className={cn("absolute left-[11px] top-4 bottom-4 w-[2px] rounded-full opacity-20", deal.stage === 'won' ? 'bg-emerald-500' : deal.stage === 'lost' ? 'bg-rose-500' : wf.dot)} />
                          {wf.steps.map((step, i) => (
                            <motion.div 
                              initial={{ opacity: 0, x: -10 }} 
                              animate={{ opacity: 1, x: 0 }} 
                              transition={{ delay: i * 0.08 }}
                              key={step.key} 
                              className="relative flex items-start gap-4 text-sm group"
                            >
                              <button 
                                onClick={() => {
                                  const newChecked = { ...checkedItems, [step.key]: !checkedItems[step.key] };
                                  setCheckedItems(newChecked);
                                  onUpdate(deal.id, { metadata: { ...(deal.metadata || {}), checklist_progress: newChecked } });
                                }}
                                className={cn(
                                "relative z-10 w-6 h-6 rounded-full bg-white border-2 flex items-center justify-center text-[10px] font-bold shrink-0 mt-2 shadow-sm transition-all duration-300 group-hover:scale-110",
                                checkedItems[step.key] ? 'bg-emerald-500 border-emerald-500 text-white shadow-[0_0_12px_rgba(52,211,153,0.5)]' :
                                deal.stage === 'won' ? 'border-emerald-200 text-emerald-600 group-hover:border-emerald-400 group-hover:shadow-[0_0_12px_rgba(52,211,153,0.5)]' : 
                                deal.stage === 'lost' ? 'border-rose-200 text-rose-600 group-hover:border-rose-400 group-hover:shadow-[0_0_12px_rgba(251,113,133,0.5)]' : 
                                `border-slate-200 text-slate-500 group-hover:border-slate-400 group-hover:text-slate-700 group-hover:shadow-[0_0_12px_rgba(0,0,0,0.1)]`
                              )}>
                                {checkedItems[step.key] ? <CheckCircle2 size={12} /> : i + 1}
                              </button>
                              <div className={cn("flex-1 bg-white/60 backdrop-blur-md border border-white/60 group-hover:border-white p-3.5 rounded-2xl shadow-sm transition-all group-hover:shadow-md", checkedItems[step.key] && "opacity-60")}>
                                <span className={cn("text-slate-700 leading-relaxed font-semibold transition-all", checkedItems[step.key] && "line-through text-slate-400")}>{step.text}</span>
                              </div>
                            </motion.div>
                          ))}
                        </div>
                        {wf.reminder && (
                          <div className="flex items-start gap-3 p-4 rounded-2xl bg-white/80 border border-rose-200 shadow-sm mt-4">
                            <div className="p-1.5 bg-rose-50 rounded-lg text-rose-500 shrink-0">
                              <AlertTriangle size={16} />
                            </div>
                            <p className="text-xs font-semibold text-rose-700 leading-relaxed mt-0.5">{wf.reminder}</p>
                          </div>
                        )}
                        {['proposal', 'negotiation'].includes(deal.stage) && (() => {
                          if (!currentTime) return null;
                          const rawTs = deal.last_activity || deal.lastActivity || deal.updated_at || deal.updatedAt || deal.created_at || deal.createdAt;
                          const parsedMs = rawTs ? new Date(rawTs).getTime() : currentTime;
                          const days = Number.isFinite(parsedMs) ? Math.max(0, Math.floor((currentTime - parsedMs) / 86_400_000)) : 0;
                          if (days < 3) return null;
                          const cls = days >= 7 ? 'bg-rose-600 text-white' : days >= 5 ? 'bg-orange-500 text-white' : 'bg-amber-500 text-white';
                          return (
                            <div className={cn('px-3 py-2.5 rounded-xl text-xs font-bold text-center shadow-sm', cls)}>
                              {days >= 7 ? '🔴' : days >= 5 ? '🟠' : '🟡'} ดีลหยุดนิ่งมา {days} วันแล้ว! {days >= 7 ? 'ต้องรีบตามด่วน' : 'ควรติดต่อด่วน'}
                            </div>
                          );
                        })()}
                      </div>
                    )}
                  </motion.div>
                )}

                {/* ── AI TAB ── */}
                {activeTab === 'ai' && (
                  <motion.div key="ai" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }} className="p-6 space-y-4">
                    <div className="bg-[#FEF9C3]/45 dark:bg-white/[0.04] border border-amber-200/70 dark:border-white/10 rounded-[24px] p-5">
                      <div className="flex items-center justify-between mb-5">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-[#222326] dark:bg-[#FACC15] flex items-center justify-center text-[#FACC15] dark:text-[#18181A] shadow-md">
                            <Sparkles size={18} />
                          </div>
                          <div>
                            <h3 className="text-sm font-bold text-[#18181A] dark:text-white">AI Sales Strategy</h3>
                            <p className="text-[10px] text-[#5C5E64] dark:text-[#FACC15] font-bold uppercase tracking-widest">Powered by Gemini</p>
                          </div>
                        </div>
                        <Button variant="ghost" size="sm" onClick={handleAIAnalysis} disabled={isAnalyzing}
                          className="text-xs font-bold text-[#18181A] dark:text-[#FACC15] hover:bg-[#FEF9C3] dark:hover:bg-white/10 rounded-full px-3">
                          {isAnalyzing ? <Loader2 size={13} className="animate-spin" /> : 'วิเคราะห์ใหม่'}
                        </Button>
                      </div>

                      <AnimatePresence mode="wait">
                        {isAnalyzing ? (
                          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="py-10 flex flex-col items-center gap-4">
                            <div className="w-10 h-10 border-4 border-amber-200 border-t-[#222326] dark:border-t-[#FACC15] rounded-full animate-spin" />
                            <p className="text-xs font-bold text-[#5C5E64] dark:text-[#FACC15] uppercase tracking-widest">กำลังวิเคราะห์...</p>
                          </motion.div>
                        ) : aiAnalysis ? (
                          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="relative">
                            <div className={cn("space-y-4 transition-all duration-500", isGuestAccount && "blur-[6px] opacity-60 pointer-events-none")}>
                              <div className="grid grid-cols-2 gap-3">
                                <div className="bg-white dark:bg-[#1D1E22] rounded-xl p-4 border border-black/[0.06] dark:border-white/10 shadow-sm text-center">
                                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Win Likelihood</p>
                                  <span className="text-3xl font-black text-[#18181A] dark:text-white">{aiAnalysis.win_likelihood}%</span>
                                </div>
                                <div className="bg-white dark:bg-[#1D1E22] rounded-xl p-4 border border-black/[0.06] dark:border-white/10 shadow-sm text-center">
                                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">ความเสี่ยง</p>
                                  <span className={cn('text-sm font-black', aiAnalysis.risk_level === 'high' ? 'text-rose-600' : aiAnalysis.risk_level === 'medium' ? 'text-amber-600' : 'text-emerald-600')}>
                                    {aiAnalysis.risk_level === 'high' ? '🔴 สูง' : aiAnalysis.risk_level === 'medium' ? '🟡 ปานกลาง' : '🟢 ต่ำ'}
                                  </span>
                                </div>
                              </div>
                              <div className="bg-white dark:bg-[#1D1E22] rounded-xl p-4 border border-black/[0.06] dark:border-white/10 shadow-sm space-y-2">
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">กลยุทธ์แนะนำ</p>
                                <p className="text-sm text-[#18181A] dark:text-slate-200 leading-relaxed font-medium whitespace-pre-line">{aiAnalysis.strategy}</p>
                              </div>
                              <div className="bg-[#222326] dark:bg-[#FACC15] rounded-2xl p-4 text-white dark:text-[#18181A] shadow-lg shadow-black/15">
                                <p className="text-[10px] font-bold uppercase tracking-widest opacity-70 mb-1">Next Step สำคัญ</p>
                                <p className="text-sm font-bold">{aiAnalysis.next_step}</p>
                              </div>
                            </div>
                            
                            {/* Blur Overlay for Guests */}
                            {isGuestAccount && (
                              <div className="absolute inset-0 z-10 flex flex-col items-center justify-center p-6 text-center">
                                <div className="w-14 h-14 bg-gradient-to-br from-amber-400 to-orange-500 rounded-2xl flex items-center justify-center text-white shadow-xl shadow-amber-500/30 mb-4 transform -rotate-6">
                                  <Sparkles size={24} />
                                </div>
                                <h4 className="text-lg font-black text-slate-900 mb-2">บทวิเคราะห์พิเศษสำหรับ Pro</h4>
                                <p className="text-sm text-slate-600 font-medium mb-6">คุณกำลังดูตัวอย่างบทวิเคราะห์ ปลดล็อค Premium เพียง 299 บาท เพื่อดูแผนกลยุทธ์ฉบับเต็ม!</p>
                                <button 
                                  onClick={() => openPaywall('default')}
                                  className="px-6 py-3 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl shadow-lg transition-all active:scale-95"
                                >
                                  ปลดล็อคบทวิเคราะห์ 🚀
                                </button>
                              </div>
                            )}
                          </motion.div>
                        ) : (
                          <div className="py-10 text-center">
                            <div className="w-14 h-14 rounded-full bg-white flex items-center justify-center mx-auto mb-4 shadow-sm border border-slate-100">
                              <Zap size={24} className="text-slate-300" />
                            </div>
                            <p className="text-sm font-medium text-slate-400">กดปุ่ม &ldquo;วิเคราะห์ใหม่&rdquo; เพื่อให้ AI ประเมินโอกาสปิดดีล</p>
                          </div>
                        )}
                      </AnimatePresence>
                    </div>
                  </motion.div>
                )}

                {/* ── EDIT TAB ── */}
                {activeTab === 'edit' && (
                  <motion.div key="edit" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }} className="p-6 space-y-6">
                    {/* Deal info */}
                    <div className="space-y-4">
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                        <TrendingUp size={11} /> ข้อมูลดีล
                      </p>
                      <div className="space-y-3">
                        <div className="space-y-1.5">
                          <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">ชื่อดีล</label>
                          <Input value={localEdit.title} onChange={e => setField('title', e.target.value)} onBlur={() => saveField('title', localEdit.title)}
                            className="rounded-xl h-11 bg-white dark:bg-white/[0.05] border-black/[0.08] dark:border-white/10 font-bold text-[#18181A] dark:text-white focus:border-[#222326] dark:focus:border-[#FACC15]" />
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">ชื่อบริษัท</label>
                          <Input value={localEdit.company} onChange={e => setField('company', e.target.value)} onBlur={() => saveField('company', localEdit.company)}
                            className="rounded-xl h-11 bg-white dark:bg-white/[0.05] border-black/[0.08] dark:border-white/10 font-bold text-[#18181A] dark:text-white focus:border-[#222326] dark:focus:border-[#FACC15]" />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-1.5">
                            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">มูลค่า (บาท)</label>
                            <Input type="number" value={localEdit.value} onChange={e => setField('value', e.target.value)} onBlur={() => saveField('value', localEdit.value)}
                              className="rounded-xl h-11 bg-white dark:bg-white/[0.05] border-black/[0.08] dark:border-white/10 font-bold focus:border-[#222326] dark:focus:border-[#FACC15] text-[#18181A] dark:text-[#FACC15]" />
                          </div>
                          <div className="space-y-1.5">
                            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">โอกาส (%)</label>
                            <Input type="number" min="0" max="100" value={localEdit.probability} onChange={e => setField('probability', e.target.value)} onBlur={() => saveField('probability', localEdit.probability)}
                              className="rounded-xl h-11 bg-white dark:bg-white/[0.05] border-black/[0.08] dark:border-white/10 font-bold text-[#18181A] dark:text-white focus:border-[#222326] dark:focus:border-[#FACC15]" />
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-1.5">
                            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">วันคาดว่าจะปิด</label>
                            <input type="date" value={localEdit.expected_close_date} onChange={e => setField('expected_close_date', e.target.value)} onBlur={() => saveField('expected_close_date', localEdit.expected_close_date || null)}
                              className="w-full h-11 rounded-xl bg-white dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/10 px-3 outline-none text-sm font-bold text-[#18181A] dark:text-white focus:border-[#222326] dark:focus:border-[#FACC15] transition-all" />
                          </div>
                          {['won', 'lost'].includes(deal.stage) && (
                            <div className="space-y-1.5">
                              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">วันปิดจริง</label>
                              <input type="date" value={localEdit.actual_close_date || ''} onChange={e => setField('actual_close_date', e.target.value)} onBlur={() => saveField('actual_close_date', localEdit.actual_close_date ? new Date(localEdit.actual_close_date + 'T12:00:00').toISOString() : null)}
                                className="w-full h-11 rounded-xl bg-white dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/10 px-3 outline-none text-sm font-bold text-[#18181A] dark:text-white focus:border-[#222326] dark:focus:border-[#FACC15] transition-all" />
                            </div>
                          )}
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">ขั้นตอนการขาย</label>
                          <select
                            value={localEdit.stage}
                            onChange={e => {
                              if (shouldBlockBasic) {
                                openPaywall(isGuestAccount ? 'default' : 'trial_ended');
                                return;
                              }
                              const s = e.target.value;
                              if (s === 'won' || s === 'lost') { onRequestCloseStage?.(s); }
                              else { setField('stage', s); onUpdate(deal.id, { stage: s }); }
                            }}
                            disabled={deal.stage === 'won' || deal.stage === 'lost'}
                            className="w-full h-11 rounded-xl bg-white dark:bg-[#1D1E22] border border-black/[0.08] dark:border-white/10 px-3 font-semibold outline-none text-sm text-[#18181A] dark:text-white focus:border-[#222326] dark:focus:border-[#FACC15] transition-all disabled:opacity-50"
                          >
                            {STAGES.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
                          </select>
                        </div>
                        <div className="grid grid-cols-2 gap-3 pt-1">
                          <div className="flex items-center gap-2 h-11">
                            <input
                              type="checkbox"
                              id="is_recurring_edit"
                              checked={localEdit.is_recurring}
                              onChange={e => {
                                const val = e.target.checked;
                                setField('is_recurring', val);
                                saveField('is_recurring', val);
                              }}
                              className="w-4 h-4 rounded text-[#222326] focus:ring-[#FACC15] accent-[#222326] border-slate-300 cursor-pointer"
                            />
                            <label htmlFor="is_recurring_edit" className="text-xs font-bold text-slate-600 dark:text-slate-300 cursor-pointer">
                              ดีลต่ออายุ (Recurring)
                            </label>
                          </div>
                          {localEdit.is_recurring && (
                            <div className="space-y-1.5 animate-fadeIn">
                              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">วันต่ออายุสัญญา</label>
                              <input
                                type="date"
                                value={localEdit.renewal_date}
                                onChange={e => setField('renewal_date', e.target.value)}
                                onBlur={() => saveField('renewal_date', localEdit.renewal_date || null)}
                                className="w-full h-11 rounded-xl bg-white dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/10 px-3 outline-none text-sm font-bold text-[#18181A] dark:text-white focus:border-[#222326] dark:focus:border-[#FACC15] transition-all"
                              />
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Contact info */}
                    <div className="space-y-4">
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                        <User size={11} /> ข้อมูลผู้ติดต่อ
                      </p>
                      <div className="space-y-3">
                        <div className="space-y-1.5">
                          <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">ชื่อผู้ติดต่อ</label>
                          <Input placeholder="ชื่อผู้ติดต่อ" value={localEdit.contact} onChange={e => setField('contact', e.target.value)} onBlur={() => saveField('contact', localEdit.contact)}
                            className="rounded-xl h-11 bg-white dark:bg-white/[0.05] border-black/[0.08] dark:border-white/10 text-[#18181A] dark:text-white focus:border-[#222326] dark:focus:border-[#FACC15]" />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-1.5">
                            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">เบอร์โทร</label>
                            <Input placeholder="0XX-XXX-XXXX" value={localEdit.contact_phone} onChange={e => setField('contact_phone', e.target.value)} onBlur={() => saveField('contact_phone', localEdit.contact_phone)}
                              className="rounded-xl h-11 bg-white dark:bg-white/[0.05] border-black/[0.08] dark:border-white/10 text-[#18181A] dark:text-white focus:border-[#222326] dark:focus:border-[#FACC15]" />
                          </div>
                          <div className="space-y-1.5">
                            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">อีเมล</label>
                            <Input placeholder="email@company.com" value={localEdit.contact_email} onChange={e => setField('contact_email', e.target.value)} onBlur={() => saveField('contact_email', localEdit.contact_email)}
                              className="rounded-xl h-11 bg-white dark:bg-white/[0.05] border-black/[0.08] dark:border-white/10 text-[#18181A] dark:text-white focus:border-[#222326] dark:focus:border-[#FACC15]" />
                          </div>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}

              </AnimatePresence>
            </div>
            
            <ConfirmDialog
              open={showDeleteConfirm}
              onOpenChange={(v) => !v && setShowDeleteConfirm(false)}
              title="ยืนยันการลบดีล"
              description="คุณต้องการลบดีลนี้ใช่หรือไม่? ข้อมูลทั้งหมดที่เกี่ยวข้องจะถูกลบและไม่สามารถกู้คืนได้"
              confirmLabel="ลบดีล"
              variant="danger"
              onConfirm={() => {
                onRequestDelete?.(deal.id);
                setShowDeleteConfirm(false);
              }}
            />
        </div>
      </DialogContent>
    </Dialog>
  );
}
