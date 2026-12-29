// The legacy build: the default one hangs in browsers more than a few months old
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.min.mjs';
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;

/** The words of each page with where they stand: [[{ text, x, y, width }]]. Throws a readable reason when there are none. */
export async function readPdf(file) {
  let pages;
  let task;
  try {
    task = pdfjsLib.getDocument({ data: await file.arrayBuffer() });
    const pdf = await task.promise;
    pages = [];
    for (let i = 1; i <= pdf.numPages; i += 1) {
      const { items } = await (await pdf.getPage(i)).getTextContent();
      pages.push(items.map((item) => ({ text: item.str, x: item.transform[4], y: item.transform[5], width: item.width })));
    }
  } catch {
    throw new Error(`เปิด ${file.name} ไม่ได้ ไฟล์อาจเสียหรือมีรหัสผ่าน`);
  } finally {
    task?.destroy();
  }
  if (!pages.some((page) => page.some((item) => item.text.trim()))) {
    throw new Error(`${file.name} เป็นภาพสแกน ระบบอ่านได้เฉพาะ PDF ที่มีตัวหนังสือ`);
  }
  return pages;
}
