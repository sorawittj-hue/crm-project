import { useState } from 'react';
import { Button } from './Button';

/** The app sets no tracking or advertising cookies, so this informs instead of asking for a choice. */
export function CookieBanner() {
  const [visible, setVisible] = useState(() => !localStorage.getItem('cookie_consent'));
  if (!visible) return null;

  return (
    <div role="region" aria-label="การเก็บข้อมูลในเบราว์เซอร์" className="fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+76px)] z-[90] flex items-center gap-3 rounded-xl border border-line bg-surface p-3 shadow-pop md:inset-x-auto md:bottom-4 md:right-4 md:max-w-sm">
      <p className="flex-1 text-[13px] leading-relaxed text-ink-2">
        แอปเก็บข้อมูลในเบราว์เซอร์เฉพาะการเข้าสู่ระบบและการตั้งค่า <a href="/privacy" className="font-medium text-brand hover:underline">รายละเอียด</a>
      </p>
      <Button size="sm" variant="outline" onClick={() => { localStorage.setItem('cookie_consent', 'acknowledged'); setVisible(false); }}>รับทราบ</Button>
    </div>
  );
}
