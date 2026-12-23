import { useState } from 'react';
import { Copy, Loader2, Sparkles } from 'lucide-react';
import { useAccessGuard } from '../../hooks/useAccessGuard';
import { STAGE_LABELS } from '../../lib/constants';
import { formatFullCurrency } from '../../lib/formatters';
import { aiText, callGeminiAPI } from '../../services/ai';
import { Button } from '../ui/Button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from '../ui/Dialog';
import { Textarea } from '../ui/Textarea';
import { useToast } from '../ui/Toast';

const DRAFTS = {
  proposal: ['ตามใบเสนอราคา', (n, t) => `เรียน ${n}\n\nขอสอบถามความคืบหน้าของใบเสนอราคา "${t}" ที่ส่งไปก่อนหน้านี้ มีจุดไหนที่อยากให้อธิบายหรือปรับเพิ่มเติมไหม\n\nยินดีแก้ไขให้ตรงกับที่ต้องการมากที่สุด`],
  meeting: ['ขอนัดคุย', (n, t) => `เรียน ${n}\n\nขอนัดคุยสั้น ๆ 15 นาที เพื่ออัปเดตเรื่อง "${t}" และตอบคำถามที่อาจมี\n\nสะดวกวันและเวลาไหนบ้าง`],
  terms: ['คุยเงื่อนไข', (n, t) => `เรียน ${n}\n\nเรื่อง "${t}" หากติดเรื่องราคาหรือเงื่อนไขข้อไหน แจ้งได้เลย จะนำไปคุยกับทีมว่าปรับให้ได้แค่ไหน\n\nสะดวกให้โทรไปคุยรายละเอียดไหม`],
  friendly: ['ทักทาย', (n, t) => `เรียน ${n}\n\nขอทักทายและอัปเดตเรื่อง "${t}" สั้น ๆ หากมีอะไรให้ทีมงานช่วยเพิ่มเติม แจ้งได้ตลอด`],
};

function FollowUpForm({ deal, onClose }) {
  const name = deal.contact ? (/^(คุณ|นพ|พญ|ดร|ผศ|รศ|ศ|นาย|นาง)/.test(deal.contact.trim()) ? deal.contact.trim() : `คุณ${deal.contact.trim()}`) : deal.company || 'ลูกค้า';
  const draft = (id) => DRAFTS[id][1](name, deal.title || 'โครงการ');
  const [kind, setKind] = useState('proposal');
  const [text, setText] = useState(() => draft('proposal'));
  const [thinking, setThinking] = useState(false);
  const { premium } = useAccessGuard();
  const { success, error } = useToast();

  const rewrite = () => premium(async () => {
    setThinking(true);
    const reply = aiText(await callGeminiAPI(`เขียนข้อความติดตามลูกค้าภาษาไทย สุภาพ สั้น ไม่เกิน 5 บรรทัด ห้ามสัญญาส่วนลดหรือเงื่อนไขที่ไม่ได้ให้ไว้ ตอบเฉพาะข้อความ
จุดประสงค์: ${DRAFTS[kind][0]}
ถึง: ${name} บริษัท: ${deal.company || '-'} เรื่อง: ${deal.title} มูลค่า: ${formatFullCurrency(deal.value)} ขั้นตอน: ${STAGE_LABELS[deal.stage]} สิ่งที่คุยค้างไว้: ${deal.next_step || '-'}`));
    setThinking(false);
    if (reply) setText(reply);
    else error('AI ยังตอบไม่ได้ตอนนี้ ใช้ข้อความตั้งต้นไปก่อนได้');
  });

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      success('คัดลอกแล้ว');
    } catch {
      error('เบราว์เซอร์ไม่อนุญาตให้คัดลอก');
    }
  };

  return (
    <div className="mt-5 space-y-4">
      <div className="seg max-w-full overflow-x-auto no-scrollbar">
        {Object.entries(DRAFTS).map(([id, [label]]) => <button key={id} type="button" aria-pressed={kind === id} onClick={() => { setKind(id); setText(draft(id)); }}>{label}</button>)}
      </div>
      <Textarea rows={8} aria-label="ข้อความ" value={text} onChange={(e) => setText(e.target.value)} />
      <DialogFooter>
        <Button variant="ghost" className="sm:mr-auto" onClick={rewrite} disabled={thinking}>{thinking ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />} ให้ AI เขียนใหม่</Button>
        <Button variant="outline" onClick={onClose}>ปิด</Button>
        <Button onClick={copy}><Copy size={15} /> คัดลอก</Button>
      </DialogFooter>
    </div>
  );
}

export default function AIFollowUpModal({ open, onOpenChange, deal }) {
  if (!deal) return null;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="p-5 md:p-6">
        <DialogTitle>ร่างข้อความติดตาม</DialogTitle>
        <DialogDescription className="mt-1">{[deal.title, deal.company].filter(Boolean).join(' · ')}</DialogDescription>
        {open && <FollowUpForm key={deal.id} deal={deal} onClose={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}
