import { useState } from 'react';
import MoneyInput from '../../ui/MoneyInput';
import { cn } from '../../../lib/utils';

/** Text that turns into an input when clicked. Enter or leaving the field saves, Escape cancels. `money` adds thousands separators. */
export default function InlineEdit({ label, value, display, type = 'text', money, onSave, className, ...inputProps }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');

  if (!editing) {
    return (
      <button type="button" onClick={() => { setDraft(String(value ?? '')); setEditing(true); }} aria-label={`แก้ไข${label}`} className={cn('-mx-1.5 max-w-full truncate rounded-md px-1.5 text-left hover:bg-sunken', className)}>
        {display}
      </button>
    );
  }
  const finish = (e) => {
    setEditing(false);
    if (e.target.dataset.cancelled || draft === String(value ?? '')) return;
    onSave(draft);
  };
  const Control = money ? MoneyInput : 'input';
  return (
    <Control
      autoFocus
      type={type}
      aria-label={label}
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={finish}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur();
        if (e.key === 'Escape') {
          e.stopPropagation();
          e.currentTarget.dataset.cancelled = '1';
          e.currentTarget.blur();
        }
      }}
      className="field h-9 w-full text-sm"
      {...inputProps}
    />
  );
}
