const MESSAGES = [
  [/invalid login credentials/i, 'อีเมลหรือรหัสผ่านไม่ถูกต้อง'],
  [/email not confirmed/i, 'ยังไม่ได้ยืนยันอีเมล เปิดลิงก์ในอีเมลที่ส่งไปก่อนเข้าสู่ระบบ'],
  [/already (been )?registered|already exists/i, 'อีเมลนี้มีบัญชีอยู่แล้ว เข้าสู่ระบบได้เลย'],
  [/password should be|weak password/i, 'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร'],
  [/invalid.*email|email.*invalid|validate email/i, 'รูปแบบอีเมลไม่ถูกต้อง'],
  [/rate limit|too many|security purposes/i, 'ลองหลายครั้งเกินไป รอสักครู่แล้วลองใหม่'],
  [/signups? not allowed|signup.*disabled/i, 'ระบบปิดรับสมัครอยู่ ติดต่อผู้ดูแลระบบ'],
  [/fetch|network/i, 'เชื่อมต่อไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่'],
];

/** A sign-in or sign-up failure in words the person can act on. */
export function authErrorMessage(error, fallback = 'ทำรายการไม่สำเร็จ ลองใหม่อีกครั้ง') {
  return MESSAGES.find(([pattern]) => pattern.test(error?.message || ''))?.[1] || fallback;
}
