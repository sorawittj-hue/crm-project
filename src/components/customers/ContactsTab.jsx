import { useState } from 'react';
import { Loader2, Mail, Pencil, Phone, Plus, Trash2 } from 'lucide-react';
import { useAccessGuard } from '../../hooks/useAccessGuard';
import { useUpdateCustomer } from '../../hooks/useCustomers';
import { Button } from '../ui/Button';
import ConfirmDialog from '../ui/ConfirmDialog';
import Field from '../ui/Field';
import Tag from '../ui/Tag';

const EMPTY = { full_name: '', role: '', phone: '', email: '', is_primary: false };

function ContactForm({ contact, saving, onSave, onCancel }) {
  const [form, setForm] = useState({ ...EMPTY, ...contact });
  const bind = (key) => ({ value: form[key] || '', onChange: (e) => setForm((f) => ({ ...f, [key]: e.target.value })) });
  return (
    <form
      onSubmit={(e) => { e.preventDefault(); onSave({ ...form, full_name: form.full_name.trim() }); }}
      className="space-y-3 rounded-xl bg-sunken p-4"
    >
      <Field label="ชื่อ" required autoFocus {...bind('full_name')} />
      <Field label="ตำแหน่ง" {...bind('role')} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="เบอร์โทร" type="tel" {...bind('phone')} />
        <Field label="อีเมล" type="email" {...bind('email')} />
      </div>
      <label className="flex items-center gap-2 text-sm text-ink">
        <input type="checkbox" className="h-4 w-4" checked={form.is_primary} onChange={(e) => setForm((f) => ({ ...f, is_primary: e.target.checked }))} />
        เป็นผู้ติดต่อหลัก
      </label>
      <div className="flex justify-end gap-2">
        <Button variant="outline" size="sm" onClick={onCancel}>ยกเลิก</Button>
        <Button type="submit" size="sm" disabled={saving}>{saving && <Loader2 size={14} className="animate-spin" />} บันทึก</Button>
      </div>
    </form>
  );
}

/** The people to talk to at a customer. Stored on the customer record. */
export default function ContactsTab({ customer }) {
  const [editing, setEditing] = useState(null); // contact, 'new' or null
  const [removing, setRemoving] = useState(null);
  const update = useUpdateCustomer();
  const { guard } = useAccessGuard();
  const contacts = Array.isArray(customer.contacts) ? customer.contacts : [];

  const saveAll = (next) => update.mutateAsync({ id: customer.id, contacts: next });
  const save = (contact) => guard(async () => {
    const saved = { ...contact, id: contact.id || crypto.randomUUID() };
    const others = contacts.map((c) => (saved.is_primary ? { ...c, is_primary: false } : c));
    const next = contact.id ? others.map((c) => (c.id === saved.id ? saved : c)) : [...others, saved];
    // The hook reports a failed save; the form stays open so nothing typed is lost
    await saveAll(next).then(() => setEditing(null), () => {});
  });

  if (customer._fromDeals) return <p className="text-sm text-ink-3">บันทึกเป็นลูกค้าในแท็บข้อมูลก่อน จึงจะเพิ่มผู้ติดต่อได้</p>;

  return (
    <div className="space-y-4">
      {editing
        ? <ContactForm key={editing.id || 'new'} contact={editing === 'new' ? null : editing} saving={update.isPending} onSave={save} onCancel={() => setEditing(null)} />
        : <Button variant="outline" size="sm" onClick={() => guard(() => setEditing('new'))}><Plus size={15} /> เพิ่มผู้ติดต่อ</Button>}

      {!contacts.length && !editing && <p className="text-sm text-ink-3">ยังไม่มีผู้ติดต่อเพิ่มเติม ใส่ผู้มีอำนาจตัดสินใจหรือฝ่ายจัดซื้อไว้ จะได้รู้ว่าต้องคุยกับใคร</p>}
      {contacts.length > 0 && (
        <ul className="divide-y divide-line border-y border-line">
          {contacts.map((c) => (
            <li key={c.id} className="flex items-center gap-1 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2 text-sm font-medium text-ink"><span className="truncate">{c.full_name}</span>{c.is_primary && <Tag tone="brand">หลัก</Tag>}</p>
                <p className="truncate text-[13px] text-ink-3">{[c.role, c.phone, c.email].filter(Boolean).join(' · ') || 'ไม่มีข้อมูลติดต่อ'}</p>
              </div>
              {c.phone && <a href={`tel:${c.phone}`} aria-label={`โทรหา ${c.full_name}`} className="icon-btn"><Phone size={16} /></a>}
              {c.email && <a href={`mailto:${c.email}`} aria-label={`ส่งอีเมลถึง ${c.full_name}`} className="icon-btn"><Mail size={16} /></a>}
              <button type="button" aria-label={`แก้ไข ${c.full_name}`} className="icon-btn" onClick={() => guard(() => setEditing(c))}><Pencil size={15} /></button>
              <button type="button" aria-label={`ลบ ${c.full_name}`} className="icon-btn hover:text-bad" onClick={() => guard(() => setRemoving(c))}><Trash2 size={15} /></button>
            </li>
          ))}
        </ul>
      )}
      <ConfirmDialog
        open={Boolean(removing)}
        onOpenChange={(open) => !open && setRemoving(null)}
        title={`ลบ ${removing?.full_name || 'ผู้ติดต่อ'}`}
        description="ผู้ติดต่อคนนี้จะถูกลบออกจากลูกค้ารายนี้"
        confirmLabel="ลบ"
        onConfirm={() => saveAll(contacts.filter((c) => c.id !== removing.id))}
      />
    </div>
  );
}
