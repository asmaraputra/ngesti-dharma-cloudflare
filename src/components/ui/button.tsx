import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-semibold transition-all duration-200 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 active:scale-[0.96]",
  {
    variants: {
      variant: {
        default:
          "bg-apple-blue text-white shadow-soft hover:bg-apple-blue/90 hover:shadow-elegant",
        destructive:
          "bg-destructive text-destructive-foreground shadow-sm hover:bg-destructive/90",
        outline:
          "border border-apple-blue/20 bg-white/50 text-apple-blue shadow-soft hover:bg-apple-blue/5 backdrop-blur-sm",
        secondary:
          "bg-apple-light-gray text-brand-text hover:bg-[#e8e8ed]",
        ghost:
          "text-brand-text hover:bg-apple-light-gray",
        link: "text-apple-blue underline-offset-4 hover:underline",
      },
      size: {
        default: "min-h-11 h-11 px-6 py-2",
        sm: "min-h-9 h-9 px-4 text-xs",
        lg: "min-h-14 h-14 px-10 text-base",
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
