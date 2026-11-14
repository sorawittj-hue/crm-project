import * as React from "react"
import { cn } from "../../lib/utils"

const Card = React.forwardRef(({ className, hover = false, glow = false, glass = false, ...props }, ref) => {
  return (
    <div
      ref={ref}
      className={cn(
        "crm-card rounded-[22px] border transition-colors duration-150",
        // Light mode — Warm Porcelain crisp white surface
        "bg-white text-zinc-900 border-[#EAE6E1] shadow-[0_4px_20px_-6px_rgba(20,20,22,0.05)]",
        // Dark mode — Warm obsidian
        "dark:bg-[#17171C] dark:text-zinc-100 dark:border-white/[0.08] dark:shadow-[0_12px_32px_-8px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.06)]",
        // Hover
        hover && "hover:border-[#D72F59]/35 hover:shadow-[0_14px_30px_-10px_rgba(215,47,89,0.10)] dark:hover:border-rose-500/35",
        glow && "border-[#D72F59]/35 dark:border-rose-500/40 shadow-[0_12px_28px_-8px_rgba(215,47,89,0.18)]",
        glass && "bg-[#FAF9F8]/90 dark:bg-white/[0.04] backdrop-blur-xl border-[#EAE6E1] dark:border-white/10",
        className
      )}
      {...props}
    />
  )
})
Card.displayName = "Card"

const CardHeader = React.forwardRef(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn("flex flex-col space-y-1.5 p-5 md:p-6", className)}
    {...props}
  />
))
CardHeader.displayName = "CardHeader"

const CardTitle = React.forwardRef(({ className, ...props }, ref) => (
  <h3
    ref={ref}
    className={cn(
      "text-base md:text-lg font-bold leading-tight tracking-tight text-slate-900 dark:text-white",
      className
    )}
    {...props}
  />
))
CardTitle.displayName = "CardTitle"

const CardDescription = React.forwardRef(({ className, ...props }, ref) => (
  <p
    ref={ref}
    className={cn("text-xs md:text-sm text-slate-500 dark:text-slate-400 font-medium", className)}
    {...props}
  />
))
CardDescription.displayName = "CardDescription"

const CardContent = React.forwardRef(({ className, ...props }, ref) => (
  <div ref={ref} className={cn("p-5 md:p-6 pt-0", className)} {...props} />
))
CardContent.displayName = "CardContent"

const CardFooter = React.forwardRef(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn("flex items-center p-5 md:p-6 pt-0 border-t border-slate-100 dark:border-white/5 mt-auto", className)}
    {...props}
  />
))
CardFooter.displayName = "CardFooter"

export { Card, CardHeader, CardFooter, CardTitle, CardDescription, CardContent }
