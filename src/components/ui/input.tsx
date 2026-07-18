import * as React from "react"

import { cn } from "@/lib/utils"

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          "flex h-11 w-full rounded-2xl border border-black/5 bg-apple-light-gray/50 px-4 py-2 text-base transition-all placeholder:text-brand-text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-apple-blue/20 focus-visible:bg-white disabled:cursor-not-allowed disabled:opacity-50 md:text-sm",
          className
        )}
        ref={ref}
        {...props}
      />
    )
  }
)
Input.displayName = "Input"

export { Input }
