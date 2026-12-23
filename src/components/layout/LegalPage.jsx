import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';

/** Reading layout for the privacy and terms pages. */
export default function LegalPage({ title, updated, children }) {
  return (
    <main className="min-h-dvh bg-canvas px-4 py-8 md:py-12">
      <article className="mx-auto max-w-2xl">
        <Link to="/" className="inline-flex items-center gap-2 text-sm text-ink-3 hover:text-ink"><ArrowLeft size={16} /> กลับหน้าหลัก</Link>
        <h1 className="mt-6 text-3xl font-semibold leading-snug text-ink">{title}</h1>
        <p className="mt-1 text-sm text-ink-3">อัปเดตล่าสุด {updated}</p>
        <div className="mt-8 text-[15px] leading-[1.8] text-ink-2 [&_h2]:mb-2 [&_h2]:mt-8 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-ink [&_li]:mt-1 [&_ul]:mt-2 [&_ul]:list-disc [&_ul]:pl-6">
          {children}
        </div>
      </article>
    </main>
  );
}
