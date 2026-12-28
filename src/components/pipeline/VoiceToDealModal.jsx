import { useEffect, useRef, useState } from 'react';
import { Loader2, Mic, Square } from 'lucide-react';
import { cn } from '../../lib/utils';
import { parseVoiceDealText } from '../../services/ai';
import { Button } from '../ui/Button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../ui/Dialog';
import DealDraftReview from './DealDraftReview';

const STAGES = ['lead', 'contact', 'proposal', 'negotiation'];
const Recognition = () => window.SpeechRecognition || window.webkitSpeechRecognition;

function VoiceForm({ onSave }) {
  const recognitionRef = useRef(null);
  const [recording, setRecording] = useState(false);
  const [reading, setReading] = useState(false);
  const [text, setText] = useState('');
  const [draft, setDraft] = useState(null);
  const [error, setError] = useState('');
  const supported = Boolean(Recognition());

  useEffect(() => () => recognitionRef.current?.abort(), []);

  const start = () => {
    const recognition = new (Recognition())();
    recognition.lang = 'th-TH';
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.onresult = (e) => setText(Array.from(e.results, (r) => r[0].transcript).join(''));
    recognition.onerror = (e) => setError(e.error === 'not-allowed' ? 'เบราว์เซอร์ไม่อนุญาตให้ใช้ไมค์ เปิดสิทธิ์ก่อนแล้วลองใหม่' : 'ฟังไม่ได้ยิน ลองใหม่อีกครั้ง');
    recognition.onend = () => setRecording(false);
    recognitionRef.current = recognition;
    setError('');
    setText('');
    setRecording(true);
    recognition.start();
  };

  const read = async () => {
    recognitionRef.current?.stop();
    setReading(true);
    setError('');
    const result = await parseVoiceDealText(text).catch(() => null);
    setReading(false);
    if (result?.disabled) return setError('AI ปิดอยู่ เปิดได้ในหน้าตั้งค่า');
    if (!result?.company && !result?.title) return setError('AI ยังแยกข้อมูลไม่ได้ ลองบอกชื่อบริษัท ชื่องาน และราคา');
    return setDraft({
      key: 'voice', source: 'เสียงพูด', company: result.company || '', title: result.title || '', value: result.value || '',
      contact: result.contact || '', expected_close_date: result.expected_close_date || '', stage: STAGES.includes(result.stage) ? result.stage : 'lead',
    });
  };

  if (draft) return <DealDraftReview drafts={[draft]} onRestart={() => { setDraft(null); setText(''); }} onSave={([deal]) => onSave(deal)} />;
  return (
    <div className="mt-5 space-y-4">
      {supported ? (
        <button
          type="button"
          onClick={() => (recording ? recognitionRef.current?.stop() : start())}
          disabled={reading}
          className={cn('mx-auto grid h-20 w-20 place-items-center rounded-full text-white transition-colors', recording ? 'animate-pulse bg-bad-fill' : 'bg-brand text-on-brand hover:bg-brand-hover')}
          aria-label={recording ? 'หยุดฟัง' : 'เริ่มพูด'}
        >
          {recording ? <Square size={24} fill="currentColor" /> : <Mic size={28} />}
        </button>
      ) : <p className="text-sm text-ink-2">เบราว์เซอร์นี้ฟังเสียงไม่ได้ พิมพ์แทนได้</p>}
      <textarea
        aria-label="ข้อความที่พูด"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="เช่น บริษัท ABC สนใจเซิร์ฟเวอร์ 2 เครื่อง ราคา 3 แสน ปิดสิ้นเดือน"
        className="field h-auto min-h-[90px] py-2.5"
      />
      {error && <p role="alert" className="text-[13px] text-bad">{error}</p>}
      <div className="flex justify-end"><Button onClick={read} disabled={reading || text.trim().length < 6}>{reading && <Loader2 size={15} className="animate-spin" />} {reading ? 'กำลังอ่าน' : 'แปลงเป็นดีล'}</Button></div>
    </div>
  );
}

export default function VoiceToDealModal({ open, onOpenChange, onSaveDeal }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} confirmClose>
      <DialogContent className="p-5 md:p-6">
        <DialogTitle>พูดเพื่อสร้างดีล</DialogTitle>
        <DialogDescription className="mt-1">บอกชื่อบริษัท งาน ราคา และวันที่ แล้วตรวจก่อนบันทึก</DialogDescription>
        {open && <VoiceForm onSave={async (deal) => { await onSaveDeal(deal); onOpenChange(false); }} />}
      </DialogContent>
    </Dialog>
  );
}
