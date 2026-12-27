import { cn } from '../../lib/utils';

export default function PageHeader({ title, description, badge, breadcrumb, rightContent, children, className }) {
  return (
    <header className={cn('mb-6', className)}>
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="min-w-0">
          {breadcrumb && <div className="mb-1">{breadcrumb}</div>}
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.01em] text-ink">{title}</h1>
            {badge}
          </div>
          {description && <div className="mt-0.5 max-w-2xl text-[13px] text-ink-3">{description}</div>}
        </div>
        {rightContent && <div className="w-full shrink-0 md:w-auto">{rightContent}</div>}
      </div>
      {children && <div className="mt-4 flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  );
}
