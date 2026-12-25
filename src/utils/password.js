export const MIN_PASSWORD = 8;

/** What is wrong with a new password, or an empty string when it is fine. */
export function passwordProblem(password, repeated) {
  if (password.length < MIN_PASSWORD) return `รหัสผ่านต้องมีอย่างน้อย ${MIN_PASSWORD} ตัวอักษร`;
  // Longer ones are cut off when saved, so part of the password would not count
  if (new TextEncoder().encode(password).length > 72) return 'รหัสผ่านยาวเกินไป';
  if (repeated !== undefined && password !== repeated) return 'รหัสผ่านทั้งสองช่องไม่ตรงกัน';
  return '';
}

/** A first password an admin can read out over the phone: no letters that look alike. */
export function suggestPassword() {
  const letters = 'abcdefghjkmnpqrstuvwxyz23456789';
  const picks = crypto.getRandomValues(new Uint32Array(12));
  return Array.from(picks, (n, i) => (i && i % 4 === 0 ? '-' : '') + letters[n % letters.length]).join('');
}
