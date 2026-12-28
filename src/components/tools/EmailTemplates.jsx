import { useState } from 'react';
import { Check, Copy, Loader2, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useAddEmailTemplate, useDeleteEmailTemplate, useEmailTemplates, useUpdateEmailTemplate } from '../../hooks/useEmailTemplates';
import { useAccessGuard } from '../../hooks/useAccessGuard';
import ConfirmDialog from '../ui/ConfirmDialog';
import { Button } from '../ui/Button';
import { RowsSkeleton } from '../ui/Skeleton';
import { Textarea } from '../ui/Textarea';
import { useToast } from '../ui/Toast';

const CATEGORIES = [
  ['follow_up', 'ติดตาม'],
  ['proposal', 'เสนอราคา'],
  ['introduction', 'แนะนำตัว'],
  ['closing', 'ปิดดีล'],
  ['win_back', 'ดึงลูกค้ากลับ'],
  ['other', 'อื่นๆ'],
];
const categoryLabel = (id) => (CATEGORIES.find(([key]) => key === id) || CATEGORIES.at(-1))[1];
const BLANK = { name: '', subject: '', body: '', category: 'follow_up' };

// Something to start from. Each opens in the form and is only stored when saved.
const STARTERS = [
  { name: 'ติดตามหลังเสนอราคา', category: 'follow_up', subject: 'สอบถามความคืบหน้าใบเสนอราคา {{company}}', body: 'เรียนคุณ {{name}}\n\nตามที่ได้ส่งใบเสนอราคามูลค่า {{value}} บาทไปก่อนหน้านี้ ไม่ทราบว่ามีข้อสงสัยหรืออยากปรับรายการไหนไหมครับ/คะ\n\nหากสะดวก รบกวนแจ้งช่วงเวลาที่โทรคุยได้ในสัปดาห์นี้\n\nขอบคุณครับ/ค่ะ' },
  { name: 'นำส่งใบเสนอราคา', category: 'proposal', subject: 'ใบเสนอราคาสำหรับ {{company}}', body: 'เรียนคุณ {{name}}\n\nแนบใบเสนอราคาตามที่คุยกันไว้ ยอดรวม {{value}} บาท ราคานี้ยืนยันได้ตามวันที่ระบุในเอกสาร\n\nหากต้องการปรับจำนวนหรือสเปก แจ้งได้เลยครับ/ค่ะ\n\nขอบคุณครับ/ค่ะ' },
  { name: 'แนะนำตัวครั้งแรก', category: 'introduction', subject: 'แนะนำตัวและขอเวลาพูดคุยกับ {{company}}', body: 'เรียนคุณ {{name}}\n\nผม/ดิฉันดูแลลูกค้าองค์กรด้านอุปกรณ์ไอที อยากขอเวลาประมาณ 15 นาที เพื่อสอบถามแผนงานของ {{company}} ในช่วงนี้\n\nสะดวกวันไหนแจ้งได้เลยครับ/ค่ะ\n\nขอบคุณครับ/ค่ะ' },
  { name: 'ขอบคุณหลังได้รับคำสั่งซื้อ', category: 'closing', subject: 'ขอบคุณสำหรับคำสั่งซื้อจาก {{company}}', body: 'เรียนคุณ {{name}}\n\nได้รับคำสั่งซื้อเรียบร้อยแล้ว ขอบคุณที่ไว้วางใจครับ/ค่ะ จะแจ้งกำหนดส่งให้ทราบอีกครั้ง\n\nระหว่างนี้หากมีเรื่องไหนให้ช่วย ติดต่อได้ตลอดครับ/ค่ะ' },
];

function TemplateForm({ initial, saving, onSave, onCancel }) {
  const [form, setForm] = useState(initial);
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSave(form); }} className="space-y-3 rounded-xl bg-sunken p-4">
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_180px]">
        <label className="block text-[13px] font-medium text-ink-2">ชื่อแม่แบบ<input required value={form.name} onChange={set('name')} placeholder="ติดตามหลังเสนอราคา" className="field mt-1" /></label>
        <label className="block text-[13px] font-medium text-ink-2">หมวด
          <select value={form.category} onChange={set('category')} className="field mt-1">{CATEGORIES.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select>
        </label>
      </div>
      <label className="block text-[13px] font-medium text-ink-2">หัวข้ออีเมล<input value={form.subject} onChange={set('subject')} className="field mt-1" /></label>
      <label className="block text-[13px] font-medium text-ink-2">เนื้อหา<Textarea required rows={7} value={form.body} onChange={set('body')} className="mt-1" /></label>
      <p className="text-xs text-ink-3">ใส่ {'{{name}}'} {'{{company}}'} {'{{value}}'} ไว้เป็นจุดที่ต้องแก้ก่อนส่ง</p>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={onCancel}>ยกเลิก</Button>
        <Button type="submit" size="sm" disabled={saving}>{saving && <Loader2 size={14} className="animate-spin" />} บันทึก</Button>
      </div>
    </form>
  );
}

export default function EmailTemplates() {
  const { data: templates = [], isLoading } = useEmailTemplates();
  const { guard } = useAccessGuard();
  const { error } = useToast();
  const add = useAddEmailTemplate();
  const update = useUpdateEmailTemplate();
  const remove = useDeleteEmailTemplate();
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState(null); // 'new' or a template id
  const [starter, setStarter] = useState(BLANK);
  const [copiedId, setCopiedId] = useState(null);
  const [deleting, setDeleting] = useState(null);

  const query = search.trim().toLowerCase();
  const shown = templates.filter((t) => !query || [t.name, t.subject, t.body, categoryLabel(t.category)].some((text) => (text || '').toLowerCase().includes(query)));

  const start = (template) => guard(() => { setStarter(template); setEditing('new'); });

  const save = async (form) => {
    try {
      if (editing === 'new') await add.mutateAsync(form);
      else await update.mutateAsync({ id: editing, ...form });
      setEditing(null);
    } catch {
      // The hook shows the error; the form stays open with what was typed
    }
  };

  const copy = async (template) => {
    try {
      await navigator.clipboard.writeText([template.subject, template.body].filter(Boolean).join('\n\n'));
      setCopiedId(template.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      error('คัดลอกไม่ได้ เบราว์เซอร์ไม่อนุญาต');
    }
  };

  if (isLoading) return <RowsSkeleton />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative min-w-0 flex-1 sm:max-w-xs">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-3" />
          <input aria-label="ค้นหาแม่แบบ" placeholder="ค้นหาแม่แบบ" value={search} onChange={(e) => setSearch(e.target.value)} className="field pl-9" />
        </div>
        <Button size="sm" onClick={() => start(BLANK)}><Plus size={15} /> เพิ่มแม่แบบ</Button>
      </div>

      {editing === 'new' && <TemplateForm initial={starter} saving={add.isPending} onSave={save} onCancel={() => setEditing(null)} />}

      {shown.length > 0 && (
        <ul className="divide-y divide-line border-t border-line">
          {shown.map((t) => (
            <li key={t.id} className="py-3">
              {editing === t.id ? (
                <TemplateForm initial={{ name: t.name || '', subject: t.subject || '', body: t.body || '', category: t.category || 'other' }} saving={update.isPending} onSave={save} onCancel={() => setEditing(null)} />
              ) : (
                <details className="group">
                  <summary className="flex cursor-pointer list-none items-center gap-3">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-ink group-hover:underline">{t.name}</span>
                      <span className="block truncate text-[13px] text-ink-3">{categoryLabel(t.category)}{t.subject && ` · ${t.subject}`}</span>
                    </span>
                    <Button variant="outline" size="sm" onClick={(e) => { e.preventDefault(); copy(t); }}>{copiedId === t.id ? <Check size={14} /> : <Copy size={14} />} {copiedId === t.id ? 'คัดลอกแล้ว' : 'คัดลอก'}</Button>
                  </summary>
                  <p className="mt-3 whitespace-pre-wrap rounded-xl bg-sunken p-4 text-sm leading-relaxed text-ink-2">{t.body}</p>
                  <div className="mt-2 flex gap-1">
                    <Button variant="ghost" size="sm" onClick={() => guard(() => setEditing(t.id))}><Pencil size={14} /> แก้ไข</Button>
                    <Button variant="ghost" size="sm" className="text-bad" onClick={() => guard(() => setDeleting(t))}><Trash2 size={14} /> ลบ</Button>
                  </div>
                </details>
              )}
            </li>
          ))}
        </ul>
      )}
      {!shown.length && editing !== 'new' && query && (
        <p className="py-10 text-center text-sm text-ink-3">ไม่พบแม่แบบที่ตรงกับ “{search.trim()}”</p>
      )}
      {!templates.length && !query && editing !== 'new' && (
        <section>
          <h2 className="text-[15px] font-semibold text-ink">ยังไม่มีแม่แบบ เริ่มจากตัวอย่างนี้ได้</h2>
          <p className="mt-0.5 text-[13px] text-ink-3">เลือกแล้วแก้ให้เป็นสำนวนของคุณก่อนบันทึก</p>
          <ul className="mt-3 divide-y divide-line border-y border-line">
            {STARTERS.map((t) => (
              <li key={t.name}>
                <button type="button" onClick={() => start(t)} className="group flex w-full items-center gap-3 py-3 text-left">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-ink group-hover:underline">{t.name}</span>
                    <span className="block truncate text-[13px] text-ink-3">{categoryLabel(t.category)} · {t.subject}</span>
                  </span>
                  <Plus size={16} className="shrink-0 text-ink-3 group-hover:text-ink" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="ลบแม่แบบนี้?"
        description={`“${deleting?.name || ''}” จะถูกลบถาวร`}
        confirmLabel="ลบแม่แบบ"
        onConfirm={() => remove.mutateAsync(deleting.id)}
      />
    </div>
  );
}
