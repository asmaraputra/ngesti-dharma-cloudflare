import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium tabular-nums transition-[color,background-color,border-color,box-shadow,transform] duration-200 ease-smooth focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent focus-visible:ring-offset-2 focus-visible:ring-offset-brand-background disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "bg-brand-accent text-brand-text shadow-soft hover:bg-brand-accent-hover active:scale-[0.96]",
        destructive:
          "bg-destructive text-destructive-foreground shadow-sm hover:bg-destructive/90 active:scale-[0.96]",
        outline:
          "border border-brand-accent/30 bg-brand-surface text-brand-text shadow-soft hover:bg-brand-accent/10 active:scale-[0.96]",
        secondary:
          "bg-brand-surface-muted text-brand-text shadow-soft hover:bg-brand-surface-muted/80 active:scale-[0.96]",
        ghost:
          "text-brand-text hover:bg-brand-accent/10 hover:text-brand-text active:scale-[0.96]",
        link: "text-brand-primary underline-offset-4 hover:text-brand-primary-hover hover:underline",
      },
      size: {
        default: "min-h-11 h-11 px-4 py-2",
        sm: "min-h-10 h-10 rounded-md px-3 text-xs",
        lg: "min-h-12 h-12 rounded-md px-8",
        icon: "min-h-11 h-11 min-w-11 w-11",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button"
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    )
  }
)
Button.displayName = "Button"

export { Button, buttonVariants }
