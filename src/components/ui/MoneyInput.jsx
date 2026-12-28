import { useLayoutEffect, useRef } from 'react';
import { countDigits, groupDigits, plainNumber } from '../../utils/moneyText';

/** A money field that shows 2,100,000 while typing. `onChange` gets the plain number as text, like a number input. */
export default function MoneyInput({ value, onChange, ...props }) {
  const input = useRef(null);
  const caret = useRef(null);
  const shown = groupDigits(plainNumber(value));

  // Commas come and go to the left of the cursor, so it is put back after the same digit
  useLayoutEffect(() => {
    if (caret.current === null || document.activeElement !== input.current) return;
    let at = 0;
    for (let digits = 0; at < shown.length && digits < caret.current; at += 1) if (shown[at] !== ',') digits += 1;
    input.current.setSelectionRange(at, at);
    caret.current = null;
  });

  return (
    <input
      {...props}
      ref={input}
      type="text"
      inputMode="decimal"
      autoComplete="off"
      value={shown}
      onChange={(event) => {
        const { value: text, selectionStart } = event.target;
        caret.current = countDigits(text.slice(0, selectionStart ?? text.length));
        onChange({ target: { value: plainNumber(text) } });
      }}
    />
  );
}
