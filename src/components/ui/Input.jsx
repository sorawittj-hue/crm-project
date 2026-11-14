import * as React from "react"
import { cn } from "../../lib/utils"

const Input = React.forwardRef(({ className, type, label, error, hint, icon: Icon, ...props }, ref) => {
  const generatedId = React.useId()
  const inputId = props.id || generatedId
  const messageId = `${inputId}-message`
  return (
    <div className="relative w-full">
      {label && (
        <label htmlFor={inputId} className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
          {label}
        </label>
      )}
      <div className="relative group">
        {Icon && (
          <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400 dark:text-zinc-500 group-focus-within:text-[#D72F59] transition-colors duration-200 pointer-events-none">
            <Icon size={16} />
          </div>
        )}
        <input
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || hint ? messageId : undefined}
          type={type}
          className={cn(
            "flex h-11 w-full rounded-xl border px-4 py-2 text-sm transition-all duration-200 ease-out outline-none",
            // Light
            "bg-white text-zinc-900 border-[#E5E0DA] placeholder:text-zinc-400 hover:border-[#D4CEC7] focus:border-[#D72F59] focus:ring-4 focus:ring-[#D72F59]/10 shadow-2xs",
            // Dark
            "dark:bg-[#121216] dark:text-white dark:border-white/10 dark:placeholder:text-zinc-500 dark:hover:border-white/20 dark:focus:border-[#D72F59] dark:focus:ring-4 dark:focus:ring-[#D72F59]/20",
            Icon && "pl-10",
            error && "border-rose-500 dark:border-rose-500 focus:ring-rose-500/20",
            className
          )}
          ref={ref}
          {...props}
        />
      </div>
      {error && <p id={messageId} role="alert" className="mt-1.5 text-[11px] font-semibold text-rose-500 ml-0.5">{error}</p>}
      {hint && !error && <p id={messageId} className="mt-1.5 text-[11px] font-medium text-slate-400 dark:text-slate-500 ml-0.5">{hint}</p>}
    </div>
  )
})
Input.displayName = "Input"

export { Input }
