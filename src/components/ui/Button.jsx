import * as React from 'react';
import { cn } from '../../lib/utils';

const base =
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg font-medium select-none transition-[color,background-color,border-color,transform,filter] duration-150 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50';

const quiet = 'text-ink-2 hover:bg-sunken hover:text-ink';
const solid = 'bg-brand text-on-brand hover:bg-brand-hover';

const variants = {
  default: solid,
  primary: solid,
  dark: solid,
  amber: solid,
  destructive: 'bg-bad-fill text-white hover:brightness-110',
  emerald: solid,
  mint: solid,
  outline: 'border border-line-strong bg-surface text-ink hover:bg-sunken',
  glass: 'border border-line-strong bg-surface text-ink hover:bg-sunken',
  secondary: 'bg-sunken text-ink hover:bg-line',
  ghost: quiet,
  minimal: quiet,
  link: 'link h-auto touch:min-h-0 p-0',
};

const sizes = {
  default: 'h-10 touch:min-h-11 px-4 text-sm',
  sm: 'h-9 touch:min-h-11 px-3 text-[13px]',
  lg: 'h-11 px-5 text-[15px]',
  icon: 'h-10 w-10 touch:min-h-11 touch:min-w-11 p-0',
  xs: 'h-7 touch:min-h-9 px-2.5 text-xs',
};

const Button = React.forwardRef(
  ({ className, variant = 'default', size = 'default', type = 'button', ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      data-variant={variant}
      className={cn(base, sizes[size] || sizes.default, variants[variant] || variants.default, className)}
      {...props}
    />
  )
);
Button.displayName = 'Button';

export { Button };
