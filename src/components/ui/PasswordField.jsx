import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import Field from './Field';

/** A password input with a button to show what was typed. */
export default function PasswordField({ className = '', ...props }) {
  const [shown, setShown] = useState(false);
  return (
    <div className={`relative ${className}`}>
      <Field type={shown ? 'text' : 'password'} required {...props} style={{ paddingRight: 44 }} />
      <button type="button" className="icon-btn absolute right-0.5 top-[27px]" aria-label={shown ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'} onClick={() => setShown((v) => !v)}>
        {shown ? <EyeOff size={17} /> : <Eye size={17} />}
      </button>
    </div>
  );
}
