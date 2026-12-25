const MAX_WIDTH = 480;
const MAX_HEIGHT = 240;

/** A picture small enough to keep in the settings, as a data URL. Keeps transparency. */
export async function shrinkImage(file) {
  if (file.size > 10 * 1024 * 1024) throw new Error('รูปใหญ่เกิน 10 MB');
  const image = await createImageBitmap(file).catch(() => null);
  if (!image) throw new Error('เปิดรูปนี้ไม่ได้ ใช้ไฟล์ PNG หรือ JPG');
  const scale = Math.min(1, MAX_WIDTH / image.width, MAX_HEIGHT / image.height);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  return canvas.toDataURL(file.type === 'image/jpeg' ? 'image/jpeg' : 'image/png', 0.9);
}
