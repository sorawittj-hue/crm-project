const HUES = [212, 252, 318, 24, 158, 190, 284, 44];
const LEGAL = /^(บริษัท|บจก\.?|บมจ\.?|หจก\.?|ห้างหุ้นส่วนจำกัด|ร้าน|โรงพยาบาล|โรงเรียน|the)\s*/i;

/** Up to two letters. Thai names use their first consonant, since a leading vowel alone reads as nothing. */
export function companyInitials(name) {
  const words = String(name || '').trim().replace(LEGAL, '').split(/[\s\-_/&.]+/).filter((w) => /[\p{L}\p{N}]/u.test(w));
  if (!words.length) return '?';
  const first = words[0].replace(/^[^\p{L}\p{N}]+/u, '');
  if (/^[\u0E00-\u0E7F]/.test(first)) return first.replace(/^[เแโใไ]/, '').charAt(0) || first.charAt(0);
  const second = words[1] && /^[A-Za-z0-9]/.test(words[1]) ? words[1].charAt(0) : '';
  return (first.charAt(0) + second).toUpperCase();
}

export function companyHue(name) {
  let hash = 0;
  for (const ch of String(name || '').trim().toLowerCase()) hash = (hash * 31 + ch.codePointAt(0)) >>> 0;
  return HUES[hash % HUES.length];
}
