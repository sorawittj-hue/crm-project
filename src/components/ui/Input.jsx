import * as React from "react"
import { cn } from "../../lib/utils"

const Input = React.forwardRef(({ className, type, label, error, hint, icon: Icon, ...props }, ref) => {
  const generatedId = React.useId()
  const inputId = props.id || generatedId
  const messageId = `${inputId}-message`
  return (
    <div className="relative w-full">
      {label && (
        <label htmlFor={inputId} className="block text-[13px] font-medium text-ink-2 mb-1.5">
          {label}
        </label>
      )}
      <div className="relative group">
        {Icon && (
          <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-3 group-focus-within:text-brand transition-colors duration-200 pointer-events-none">
            <Icon size={16} />
          </div>
        )}
        <input
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || hint ? messageId : undefined}
          type={type}
          className={cn(
            "field",
            Icon && "pl-10",
            error && "border-bad focus:border-bad",
            className
          )}
          ref={ref}
          {...props}
        />
      </div>
      {error && <p id={messageId} role="alert" className="mt-1.5 text-xs text-bad">{error}</p>}
      {hint && !error && <p id={messageId} className="mt-1.5 text-xs text-ink-3">{hint}</p>}
    </div>
  )
})
Input.displayName = "Input"

export { Input }
