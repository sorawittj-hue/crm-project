import { useState } from 'react';
import { Check, Copy, Loader2, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useAddEmailTemplate, useDeleteEmailTemplate, useEmailTemplates, useUpdateEmailTemplate } from '../../hooks/useEmailTemplates';
import { useAccessGuard } from '../../hooks/useAccessGuard';
import ConfirmDialog from '../ui/ConfirmDialog';
import { Button } from '../ui/Button';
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
  const [copiedId, setCopiedId] = useState(null);
  const [deleting, setDeleting] = useState(null);

  const query = search.trim().toLowerCase();
  const shown = templates.filter((t) => !query || [t.name, t.subject, t.body, categoryLabel(t.category)].some((text) => (text || '').toLowerCase().includes(query)));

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

  if (isLoading) return <p className="flex items-center justify-center gap-2 py-12 text-sm text-ink-3"><Loader2 size={16} className="animate-spin" /> กำลังโหลด</p>;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative min-w-0 flex-1 sm:max-w-xs">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-3" />
          <input aria-label="ค้นหาแม่แบบ" placeholder="ค้นหาแม่แบบ" value={search} onChange={(e) => setSearch(e.target.value)} className="field pl-9" />
        </div>
        <Button size="sm" onClick={() => guard(() => setEditing('new'))}><Plus size={15} /> เพิ่มแม่แบบ</Button>
      </div>

      {editing === 'new' && <TemplateForm initial={BLANK} saving={add.isPending} onSave={save} onCancel={() => setEditing(null)} />}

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
                      <span className="block truncate text-sm font-medium text-ink group-hover:text-brand">{t.name}</span>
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
      {!shown.length && editing !== 'new' && (
        <p className="py-10 text-center text-sm text-ink-3">{query ? `ไม่พบแม่แบบที่ตรงกับ “${search.trim()}”` : 'ยังไม่มีแม่แบบ เพิ่มอีเมลที่ส่งบ่อยไว้ จะได้ไม่ต้องพิมพ์ใหม่ทุกครั้ง'}</p>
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
