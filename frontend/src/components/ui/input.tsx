import * as React from "react"
import { Input as InputPrimitive } from "@base-ui/react/input"
import { cn } from "cn"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      className={cn(
        "h-8 w-full min-w-0 rounded-[5px] border border-[var(--line-strong)] bg-[var(--canvas)] px-2.5 py-1 text-[12.5px] text-[var(--ink)] placeholder:text-[var(--ink-3)] shadow-none outline-none transition-colors file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-xs file:font-medium file:text-foreground focus-visible:border-[var(--ink)] disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-55",
        className
      )}
      {...props}
    />
  )
}

export { Input }
