const THAI_ZERO = '๐'.charCodeAt(0);

/** Whatever was typed or pasted ("฿1,234.50", "๑๒๓") as a plain number in text form. */
export function plainNumber(text) {
  const kept = String(text ?? '')
    .replace(/[๐-๙]/g, (digit) => String(digit.charCodeAt(0) - THAI_ZERO))
    .replace(/[^\d.]/g, '');
  const [whole, ...rest] = kept.split('.');
  const trimmed = whole.replace(/^0+(?=\d)/, '');
  return rest.length ? `${trimmed}.${rest.join('')}` : trimmed;
}

/** "2100000" → "2,100,000". Keeps an unfinished "12." as it is. */
export function groupDigits(plain) {
  const [whole, rest] = plain.split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+$)/g, ',');
  return rest === undefined ? grouped : `${grouped}.${rest}`;
}

/** Characters that stay put when commas are added: digits and the point. */
export const countDigits = (text) => text.replace(/[^\d.๐-๙]/g, '').length;
