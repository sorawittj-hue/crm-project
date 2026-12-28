import { useState } from 'react';
import { useAddActivity } from '../../hooks/useActivities';
import { Dialog, DialogContent, DialogTitle } from '../ui/Dialog';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { addDays, toISODate } from '../../utils/workQueue';

const tomorrowMorning = () => `${toISODate(addDays(new Date(), 1))}T09:00`;

function TaskForm({ deals, onDone }) {
  const addActivity = useAddActivity();
  const [title, setTitle] = useState('');
  const [dealId, setDealId] = useState('');
  const [when, setWhen] = useState(tomorrowMorning);
  const [error, setError] = useState('');

  const save = async (e) => {
    e.preventDefault();
    const scheduledAt = new Date(when);
    if (!title.trim() || Number.isNaN(scheduledAt.getTime())) {
      setError('ใส่ชื่องานและวันเวลาให้ครบ');
      return;
    }
    try {
      await addActivity.mutateAsync({ silent: true, type: 'task', title: title.trim(), deal_id: dealId || null, scheduled_at: scheduledAt.toISOString() });
      onDone();
    } catch (err) {
      setError(err.message || 'บันทึกไม่สำเร็จ ลองอีกครั้ง');
    }
  };

  return (
    <form onSubmit={save} className="space-y-4">
      <DialogTitle>เพิ่มนัด</DialogTitle>
      <Input label="เรื่อง" autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder="เช่น โทรถามผลใบเสนอราคา" />
      <label className="block text-[13px] font-medium text-ink-2">
        ดีลที่เกี่ยวข้อง
        <select value={dealId} onChange={(e) => setDealId(e.target.value)} className="field mt-1.5">
          <option value="">ไม่ผูกกับดีล</option>
          {deals.filter((d) => !['won', 'lost'].includes(d.stage)).map((d) => (
            <option key={d.id} value={d.id}>{[d.company, d.title].filter(Boolean).join(' · ')}</option>
          ))}
        </select>
      </label>
      <Input label="วันและเวลา" type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
      {error && <p role="alert" className="text-[13px] text-bad">{error}</p>}
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onDone}>ยกเลิก</Button>
        <Button type="submit" disabled={addActivity.isPending}>{addActivity.isPending ? 'กำลังบันทึก' : 'เพิ่มนัด'}</Button>
      </div>
    </form>
  );
}

export default function TaskDialog({ open, deals, onClose }) {
  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()} confirmClose>
      <DialogContent className="max-w-md p-5">{open && <TaskForm deals={deals} onDone={onClose} />}</DialogContent>
    </Dialog>
  );
}
