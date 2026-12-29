import { useRef, useState } from 'react';
import { FileUp, Loader2, Trash2 } from 'lucide-react';
import { useDeleteIctStandard, useSaveIctStandard } from '../../../hooks/useIctStandards';
import { cn } from '../../../lib/utils';
import { compareStandards, hasLostMarks, pageLines, parseIctStandard, standardProblems } from '../../../utils/ictStandard';
import { Button } from '../../ui/Button';
import ConfirmDialog from '../../ui/ConfirmDialog';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../../ui/Dialog';

const MAX_BYTES = 30 * 1024 * 1024;
const baht = (n) => (n ? n.toLocaleString('th-TH') : 'อ่านไม่ได้');

async function readStandard(file) {
  if (file.size > MAX_BYTES) throw new Error('ไฟล์ใหญ่เกิน 30 MB');
  const { readPdf } = await import('../../../utils/readPdf');
  const pages = await readPdf(file);
  const standard = parseIctStandard(pages.map(pageLines));
  if (!standard) throw new Error('ไฟล์นี้ไม่ใช่เกณฑ์ราคากลางและคุณลักษณะพื้นฐานของกระทรวงดิจิทัลฯ หรือรูปแบบเปลี่ยนไปจนอ่านไม่ได้');
  if (hasLostMarks(standard)) throw new Error('ไฟล์นี้วรรณยุกต์หายจนใช้เทียบไม่ได้ ใช้ไฟล์ต้นฉบับจากเว็บกระทรวงดิจิทัลฯ แทน');
  return { ...standard, file_name: file.name };
}

const Names = ({ title, items }) => items.length > 0 && (
  <details>
    <summary className="cursor-pointer py-1.5 text-sm text-ink">{title} {items.length} รายการ</summary>
    <ul className="space-y-1 pb-2 pl-4 text-[13px] text-ink-2">{items.map((i) => <li key={i.no}>{i.name} · {baht(i.price)}</li>)}</ul>
  </details>
);

const isSame = (before, after) => Object.values(compareStandards(before, after)).every((list) => !list.length);

/** What the new file holds and what it changes, before anyone relies on it. */
function Preview({ standard, current }) {
  const problems = standardProblems(standard);
  const { added, removed, changed } = compareStandards(current, standard);
  const prices = changed.filter((c) => c.was.price !== c.item.price);
  const specs = changed.filter((c) => c.newSpecs.length || c.goneSpecs.length);
  const same = isSame(current, standard);
  return (
    <div className="space-y-4">
      <div>
        <p className="font-semibold text-ink">ฉบับ{standard.label}</p>
        <p className="mt-0.5 text-[13px] text-ink-2">อ่านได้ {standard.items.length} รายการ{standard.announced && ` · ประกาศ ${standard.announced}`}</p>
      </div>
      {problems.length > 0 && (
        <div className="rounded-xl bg-warn-soft px-4 py-3 text-sm text-ink">
          <p className="font-medium">ตรวจกับไฟล์จริงก่อนใช้</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5 text-ink-2">{problems.map((p) => <li key={p}>{p}</li>)}</ul>
        </div>
      )}
      <div>
        <p className="text-[13px] font-medium text-ink-2">{same ? `ทุกข้อเหมือนฉบับ${current.label} ที่ใช้อยู่` : `เทียบกับฉบับ${current.label} ที่ใช้อยู่`}</p>
        {prices.length > 0 && (
          <details open={prices.length <= 12}>
            <summary className="cursor-pointer py-1.5 text-sm text-ink">ราคาเปลี่ยน {prices.length} รายการ</summary>
            <ul className="divide-y divide-line pb-2 text-[13px]">
              {prices.map(({ item, was }) => (
                <li key={item.no} className="flex items-baseline justify-between gap-4 py-1.5">
                  <span className="min-w-0 text-ink-2">{item.name}</span>
                  <span className="shrink-0 tabular-nums text-ink-3">{baht(was.price)} → <span className="font-medium text-ink">{baht(item.price)}</span></span>
                </li>
              ))}
            </ul>
          </details>
        )}
        {specs.length > 0 && (
          <details>
            <summary className="cursor-pointer py-1.5 text-sm text-ink">คุณลักษณะเปลี่ยน {specs.length} รายการ</summary>
            <ul className="space-y-3 pb-2 text-[13px]">
              {specs.map(({ item, newSpecs, goneSpecs }) => (
                <li key={item.no}>
                  <p className="font-medium text-ink">{item.name}</p>
                  {goneSpecs.map((s) => <p key={s} className="mt-0.5 text-ink-3"><span className="sr-only">เดิม: </span><s>{s}</s></p>)}
                  {newSpecs.map((s) => <p key={s} className="mt-0.5 text-ink-2"><span className="sr-only">ใหม่: </span>{s}</p>)}
                </li>
              ))}
            </ul>
          </details>
        )}
        <Names title="เพิ่มใหม่" items={added} />
        <Names title="ถูกตัดออก" items={removed} />
      </div>
    </div>
  );
}

export default function IctUpdateDialog({ open, onClose, editions, onSaved }) {
  const input = useRef(null);
  const [reading, setReading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [found, setFound] = useState(null);
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState(null);
  const save = useSaveIctStandard();
  const remove = useDeleteIctStandard();
  const uploaded = editions.filter((e) => e.id);

  const close = () => {
    onClose();
    setFound(null);
    setError('');
  };
  const read = async (file) => {
    if (!file) return;
    setError('');
    setFound(null);
    setReading(true);
    try {
      setFound(await readStandard(file));
    } catch (err) {
      setError(err.message);
    }
    setReading(false);
  };
  const use = () => save.mutate(found, { onSuccess: () => { onSaved(); close(); } });
  const latest = editions[0];
  const known = found && editions.find((e) => e.key === found.key);
  const nothingNew = known && isSame(known, found);

  return (
    <>
      <Dialog open={open} onOpenChange={(next) => !next && close()} className="p-5 md:p-6">
        <DialogContent>
          <DialogTitle>อัปเดตไฟล์เกณฑ์ ICT</DialogTitle>
          <DialogDescription className="mt-1">เลือกไฟล์ PDF เกณฑ์ราคากลางฉบับใหม่จากกระทรวงดิจิทัลฯ ระบบจะแกะรายการและบอกว่าอะไรเปลี่ยน</DialogDescription>
          <div className="mt-5 space-y-5">
            <button
              type="button" disabled={reading} onClick={() => input.current.click()}
              onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => { e.preventDefault(); setDragging(false); read(e.dataTransfer.files[0]); }}
              className={cn('flex w-full flex-col items-center gap-2 rounded-xl border border-dashed px-4 text-sm transition-colors', found ? 'py-4' : 'py-8', dragging ? 'border-brand-ink bg-brand-soft' : 'border-line-strong hover:bg-sunken')}
            >
              {reading ? <Loader2 size={20} className="animate-spin text-ink-3" /> : <FileUp size={20} className="text-ink-3" />}
              <span className="font-medium text-ink">{reading ? 'กำลังอ่านไฟล์' : found ? 'เลือกไฟล์อื่น' : 'เลือกไฟล์ PDF หรือลากมาวาง'}</span>
            </button>
            <input ref={input} type="file" accept="application/pdf,.pdf" className="hidden" aria-label="ไฟล์เกณฑ์ ICT" tabIndex={-1} onChange={(e) => { read(e.target.files?.[0]); e.target.value = ''; }} />
            {error && <p role="alert" className="text-sm text-bad">{error}</p>}
            {found && <Preview standard={found} current={known || latest} />}
            {found && !known && found.key < latest.key && <p className="text-[13px] text-ink-2">ฉบับนี้เก่ากว่าฉบับที่ใช้อยู่ จะเก็บไว้ให้เลือกดู</p>}
            {!found && uploaded.length > 0 && (
              <div>
                <p className="text-[13px] font-medium text-ink-2">ฉบับที่อัปเดตไว้</p>
                <ul className="mt-1 divide-y divide-line">
                  {uploaded.map((e) => (
                    <li key={e.id} className="flex items-center justify-between gap-3 py-1.5">
                      <span className="min-w-0 text-sm text-ink">ฉบับ{e.label} <span className="block truncate text-[13px] text-ink-3">{e.file_name}</span></span>
                      <button type="button" className="icon-btn" aria-label={`ลบฉบับ${e.label}`} onClick={() => setDeleting(e)}><Trash2 size={16} /></button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {found && (
              <div className="form-actions">
                <Button variant="ghost" onClick={close}>{nothingNew ? 'ปิด' : 'ยกเลิก'}</Button>
                {!nothingNew && <Button onClick={use} disabled={save.isPending}>{save.isPending && <Loader2 size={16} className="animate-spin" />} {known ? 'แทนฉบับเดิม' : found.key < latest.key ? 'เก็บฉบับนี้' : 'ใช้ฉบับนี้'}</Button>}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(next) => !next && setDeleting(null)}
        title={`ลบเกณฑ์ฉบับ${deleting?.label || ''}`}
        description="ถ้าต้องใช้อีก ต้องอัปโหลดไฟล์ใหม่"
        confirmLabel="ลบ"
        onConfirm={() => remove.mutateAsync(deleting)}
      />
    </>
  );
}
