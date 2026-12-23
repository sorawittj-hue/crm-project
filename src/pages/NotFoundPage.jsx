import { useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/Button';

export default function NotFoundPage() {
  const navigate = useNavigate();
  return (
    <section className="flex min-h-[60vh] flex-col items-center justify-center text-center">
      <h1 className="text-2xl font-semibold text-ink">ไม่พบหน้านี้</h1>
      <p className="mt-2 text-sm text-ink-3">ลิงก์อาจถูกย้ายหรือพิมพ์ผิด</p>
      <div className="mt-6 flex gap-2">
        <Button variant="outline" onClick={() => navigate(-1)}>ย้อนกลับ</Button>
        <Button onClick={() => navigate('/command')}>ไปหน้าวันนี้</Button>
      </div>
    </section>
  );
}
