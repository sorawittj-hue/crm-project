import { motion } from 'framer-motion';
import { cn } from '../../lib/utils';

export default function PageHeader({
  icon: Icon,
  title,
  description,
  badge,
  breadcrumb,
  rightContent,
  children,
  className,
}) {
  return (
    <motion.header
      initial={{ opacity: 0, y: -12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
      className={cn(
        'crm-page-header relative mb-6 border-b border-[#EAE6E1] pb-5 dark:border-white/10',
        className,
      )}
    >
      <div className="relative z-10 flex flex-col items-start justify-between gap-4 md:flex-row md:items-center">
        <div className="flex min-w-0 items-center gap-4">
          {Icon && (
            <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#EAE6E1] bg-[#FAF9F8] text-[#D72F59] shadow-[0_4px_14px_-4px_rgba(215,47,89,0.16)] dark:border-white/10 dark:bg-[#17171C] dark:text-rose-400">
              <Icon size={20} strokeWidth={2.2} />
            </div>
          )}

          <div>
            {breadcrumb && <div className="mb-1">{breadcrumb}</div>}
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl md:text-[28px] font-bold tracking-tight text-zinc-900 dark:text-white">
                {title}
              </h1>
              {badge}
            </div>
            {description && (
              <div className="mt-1 text-xs md:text-sm font-medium text-zinc-500 dark:text-zinc-400 max-w-2xl leading-relaxed">
                {description}
              </div>
            )}
          </div>
        </div>

        {rightContent && <div className="w-full shrink-0 md:w-auto">{rightContent}</div>}
      </div>

      {children && (
        <div className="relative z-10 mt-3 flex flex-wrap items-center gap-2 border-t border-[#EAE6E1] dark:border-white/[0.08] pt-3 md:flex-wrap">
          {children}
        </div>
      )}
    </motion.header>
  );
}
