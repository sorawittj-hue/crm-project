import * as pdfjsLib from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;

/** The words of each page with where they stand: [[{ text, x, y, width }]]. Throws a readable reason when there are none. */
export async function readPdf(file) {
  let pages;
  try {
    const pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
    pages = [];
    for (let i = 1; i <= pdf.numPages; i += 1) {
      const { items } = await (await pdf.getPage(i)).getTextContent();
      pages.push(items.map((item) => ({ text: item.str, x: item.transform[4], y: item.transform[5], width: item.width })));
    }
    pdf.destroy();
  } catch {
    throw new Error(`เปิด ${file.name} ไม่ได้ ไฟล์อาจเสียหรือมีรหัสผ่าน`);
  }
  if (!pages.some((page) => page.some((item) => item.text.trim()))) {
    throw new Error(`${file.name} เป็นภาพสแกน ระบบอ่านได้เฉพาะ PDF ที่มีตัวหนังสือ`);
  }
  return pages;
}
