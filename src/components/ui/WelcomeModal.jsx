import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useDeals } from '../../hooks/useDeals';
import { useSubscription } from '../../hooks/useSubscription';
import { useAppStore } from '../../store/useAppStore';
import { Button } from './Button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from './Dialog';

const GUEST_STEPS = [
  ['ดูว่าวันนี้ต้องตามใคร', 'หน้าวันนี้เรียงดีลตามความเร่งด่วนให้แล้ว', '/command'],
  ['เลื่อนดีลไปขั้นถัดไป', 'ลากการ์ดข้ามช่อง หรือกดที่ดีลเพื่อดูประวัติและบันทึกการโทร', '/pipeline'],
  ['คำนวณ UPS และ RAID', 'เครื่องมือสำหรับทำสเปกและเสนอราคา', '/tools'],
];
const MEMBER_STEPS = [
  ['เพิ่มดีลแรก', 'ใส่แค่บริษัท ชื่อดีล วันที่ และราคา', 'quick-add'],
  ['นำเข้าลูกค้าเดิม', 'ใช้ไฟล์ CSV จาก Excel ได้', '/customers'],
  ['ตั้งเป้าส่วนตัว', 'แล้วหน้าวันนี้จะบอกว่ายังขาดอีกเท่าไร', '/settings'],
];

const KEY = 'nova_welcome_shown';

/** Shown once: to visitors per browser session, and to new members while their account is empty. */
export default function WelcomeModal() {
  const { user } = useAuth();
  const { isGuestAccount } = useSubscription();
  const { data: deals } = useDeals();
  const openQuickAdd = useAppStore((s) => s.openQuickAdd);
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const storageKey = isGuestAccount ? KEY : user && `${KEY}_${user.id}`;
  const wanted = isGuestAccount || (Boolean(user) && deals?.length === 0);

  useEffect(() => {
    const store = isGuestAccount ? sessionStorage : localStorage;
    if (!wanted || !storageKey || store.getItem(storageKey)) return undefined;
    const timer = setTimeout(() => {
      store.setItem(storageKey, 'true');
      setOpen(true);
    }, 600);
    return () => clearTimeout(timer);
  }, [wanted, storageKey, isGuestAccount]);

  const go = (target) => {
    setOpen(false);
    if (target === 'quick-add') openQuickAdd();
    else navigate(target);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen} className="max-w-md">
      <DialogContent className="p-5 md:p-6">
        <DialogTitle className="text-xl">{isGuestAccount ? 'ลองใช้ได้เลย' : 'เริ่มใช้ Nova CRM'}</DialogTitle>
        <DialogDescription className="mt-1 leading-relaxed text-ink-2">
          {isGuestAccount
            ? 'ข้อมูลที่เห็นเป็นตัวอย่าง แก้หรือลบได้ตามใจ ทุกอย่างอยู่ในเบราว์เซอร์นี้เท่านั้น'
            : 'บัญชีนี้ยังว่างอยู่ เริ่มจากข้อไหนก่อนก็ได้'}
        </DialogDescription>
        <ul className="mt-5 divide-y divide-line border-y border-line">
          {(isGuestAccount ? GUEST_STEPS : MEMBER_STEPS).map(([title, detail, target]) => (
            <li key={title}>
              <button type="button" onClick={() => go(target)} className="group flex w-full items-center gap-3 py-3 text-left">
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium text-ink group-hover:text-brand">{title}</span>
                  <span className="block text-[13px] text-ink-3">{detail}</span>
                </span>
                <ArrowRight size={16} className="shrink-0 text-ink-3 group-hover:text-brand" />
              </button>
            </li>
          ))}
        </ul>
        <Button variant="outline" className="mt-5 w-full" onClick={() => setOpen(false)}>ดูเองก่อน</Button>
      </DialogContent>
    </Dialog>
  );
}
