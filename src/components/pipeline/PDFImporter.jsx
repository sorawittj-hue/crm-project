import { useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { FileText, Loader2 } from 'lucide-react';
import { cn } from '../../lib/utils';
import { callGeminiAPI } from '../../services/ai';
import { Button } from '../ui/Button';
import DealDraftReview from './DealDraftReview';

pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;

const SCHEMA = {
  type: 'OBJECT',
  properties: {
    company: { type: 'STRING', description: 'บริษัทลูกค้าที่ได้รับใบเสนอราคา' },
    contact: { type: 'STRING', description: 'ชื่อผู้ติดต่อของลูกค้า ว่างได้' },
    value: { type: 'NUMBER', description: 'ยอดรวมทั้งใบ' },
    title: { type: 'STRING', description: 'ชื่อสั้น ๆ บอกว่าขายอะไร' },
  },
  required: ['company', 'value', 'title'],
};

async function readText(file) {
  const pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
  const pages = [];
  for (let i = 1; i <= pdf.numPages; i += 1) {
    const content = await (await pdf.getPage(i)).getTextContent();
    pages.push(content.items.map((item) => item.str).join(' '));
  }
  return pages.join('\n').trim();
}

async function readQuote(file) {
  let text;
  try {
    text = await readText(file);
  } catch {
    throw new Error(`เปิด ${file.name} ไม่ได้ ไฟล์อาจเสียหรือมีรหัสผ่าน`);
  }
  if (!text) throw new Error(`${file.name} เป็นภาพสแกน ระบบอ่านได้เฉพาะ PDF ที่มีตัวหนังสือ`);
  const result = await callGeminiAPI(`อ่านใบเสนอราคานี้แล้วดึงข้อมูลออกมา ใช้เฉพาะสิ่งที่อยู่ในเอกสาร\n\n${text}`, SCHEMA);
  if (result?.disabled) throw new Error('AI ปิดอยู่ เปิดได้ในหน้าตั้งค่า');
  if (!result?.company && !result?.title) throw new Error('AI ยังอ่านไฟล์ไม่ได้ตอนนี้ ลองใหม่อีกครั้ง');
  return {
    key: `${file.name}-${file.size}`,
    source: file.name,
    company: result.company || '',
    title: result.title || '',
    contact: result.contact || '',
    value: result.value || '',
    expected_close_date: '',
    stage: 'proposal',
  };
}

/** Drop quote PDFs, let AI read them, check the result, then save. */
export default function PDFImporter({ onSave }) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState(null);
  const [drafts, setDrafts] = useState(null);
  const [error, setError] = useState('');

  const read = async (list) => {
    const files = Array.from(list || []).filter((f) => f.type === 'application/pdf');
    if (!files.length) return setError('เลือกไฟล์ PDF');
    setError('');
    const found = [];
    const failed = [];
    for (const [i, file] of files.entries()) {
      setProgress(`กำลังอ่าน ${file.name} (${i + 1}/${files.length})`);
      try {
        found.push(await readQuote(file));
      } catch (err) {
        failed.push(err.message);
      }
    }
    setProgress(null);
    if (failed.length) setError(failed.join(' · '));
    if (found.length) setDrafts(found);
    return undefined;
  };

  const problem = error && <p role="alert" className="mt-4 text-[13px] text-bad">{error}</p>;
  if (drafts) {
    return (
      <>
        {problem}
        <DealDraftReview
          drafts={drafts}
          onRestart={() => { setDrafts(null); setError(''); }}
          onSave={onSave}
        />
      </>
    );
  }
  return (
    <>
      <div
        className={cn('mt-5 grid min-h-[220px] place-items-center rounded-xl border-2 border-dashed p-6 text-center', dragging ? 'border-brand bg-brand-soft' : 'border-line-strong')}
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); if (!progress) read(e.dataTransfer.files); }}
      >
        <input ref={inputRef} type="file" accept="application/pdf" multiple className="hidden" aria-label="ไฟล์ใบเสนอราคา" onChange={(e) => { read(e.target.files); e.target.value = ''; }} />
        {progress ? (
          <p className="flex items-center gap-2 text-sm text-ink-2"><Loader2 size={18} className="animate-spin" /> {progress}</p>
        ) : (
          <div>
            <FileText size={28} className="mx-auto text-ink-3" />
            <p className="mt-3 text-sm text-ink">ลากใบเสนอราคา PDF มาวาง ได้หลายไฟล์</p>
            <Button variant="outline" size="sm" className="mt-3" onClick={() => inputRef.current?.click()}>เลือกไฟล์</Button>
          </div>
        )}
      </div>
      {problem}
    </>
  );
}
