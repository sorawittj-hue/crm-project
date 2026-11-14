import * as React from "react"
import { cn } from "../../lib/utils"
import { motion, useReducedMotion } from "framer-motion"
import { getPressMotion } from "../../lib/motion"

const Button = React.forwardRef(({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  children,
  ...props
}, ref) => {
  const shouldReduceMotion = useReducedMotion()
  const pressMotion = getPressMotion(shouldReduceMotion)

  const baseStyles = "inline-flex items-center justify-center whitespace-nowrap font-semibold ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D72F59] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 transition-all duration-200 ease-out select-none cursor-pointer"

  const variants = {
    default:
      "bg-[#141416] hover:bg-[#27272a] dark:bg-[#D72F59] dark:hover:bg-[#BE2148] text-white rounded-full shadow-[0_4px_14px_-2px_rgba(20,20,22,0.28)] active:scale-[0.98]",
    primary:
      "bg-[#D72F59] hover:bg-[#BE2148] text-white rounded-full shadow-[0_6px_18px_-4px_rgba(215,47,89,0.42)] active:scale-[0.98]",
    dark:
      "bg-[#141416] hover:bg-[#27272a] text-white rounded-full shadow-[0_6px_18px_-4px_rgba(20,20,22,0.28)] active:scale-[0.98]",
    destructive:
      "bg-gradient-to-r from-[#D72F59] to-[#E11D48] text-white rounded-full shadow-[0_4px_14px_-2px_rgba(215,47,89,0.35)] hover:brightness-105 active:scale-[0.98]",
    outline:
      "border border-[#E5E0DA] dark:border-white/10 bg-white dark:bg-white/[0.04] text-zinc-700 dark:text-zinc-200 rounded-full hover:bg-[#FAF8F6] dark:hover:bg-white/[0.08] hover:border-[#D72F59]/40 hover:text-[#D72F59] dark:hover:text-white",
    secondary:
      "bg-[#EFECE8] dark:bg-white/10 text-zinc-900 dark:text-zinc-100 rounded-full hover:bg-[#E6E1DB] dark:hover:bg-white/15",
    ghost:
      "text-zinc-600 dark:text-zinc-300 rounded-full hover:bg-[#F4F2F0] dark:hover:bg-white/10 hover:text-zinc-900 dark:hover:text-white",
    link:
      "text-[#D72F59] dark:text-rose-400 underline-offset-4 hover:underline hover:text-[#BE2148] p-0 h-auto font-medium",
    minimal:
      "bg-transparent text-zinc-600 dark:text-zinc-400 rounded-full hover:bg-[#F4F2F0] dark:hover:bg-white/5 hover:text-zinc-900 dark:hover:text-white active:scale-[0.98]",
    emerald:
      "bg-emerald-600 hover:bg-emerald-700 text-white rounded-full shadow-[0_4px_14px_-2px_rgba(16,185,129,0.3)] active:scale-[0.98]",
    mint:
      "bg-emerald-600 hover:bg-emerald-700 text-white rounded-full shadow-[0_4px_14px_-2px_rgba(16,185,129,0.3)] active:scale-[0.98]",
    amber:
      "bg-gradient-to-r from-amber-400 to-orange-400 text-amber-950 rounded-full shadow-[0_4px_14px_-2px_rgba(245,158,11,0.3)] active:scale-[0.98]",
    glass:
      "bg-white/90 dark:bg-white/10 backdrop-blur-xl text-zinc-800 dark:text-white border border-[#EAE6E1] dark:border-white/15 shadow-sm hover:bg-white dark:hover:bg-white/15 rounded-full",
  }

  const sizes = {
    default: "h-10 md:h-11 px-5 py-2 text-sm",
    sm: "h-9 md:h-10 px-3.5 text-xs rounded-xl",
    lg: "h-11 md:h-12 px-7 text-base rounded-2xl",
    icon: "h-10 w-10 rounded-xl p-0",
    xs: "h-7 px-2.5 text-[11px] rounded-lg",
  }

  const buttonVariants = cn(
    "crm-button",
    baseStyles,
    variants[variant] || variants.default,
    sizes[size] || sizes.default,
    className
  )

  if (asChild) {
    return (
      <button
        ref={ref}
        className={buttonVariants}
        {...props}
      >
        {children}
      </button>
    )
  }

  return (
    <motion.button
      ref={ref}
      data-variant={variant}
      className={buttonVariants}
      whileHover={pressMotion.whileHover}
      whileTap={pressMotion.whileTap}
      transition={pressMotion.transition}
      {...props}
    >
      {children}
    </motion.button>
  )
})
Button.displayName = "Button"

export { Button }
