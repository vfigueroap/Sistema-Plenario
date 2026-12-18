import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md border text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "border-primary bg-primary text-primary-foreground not-disabled:hover:bg-primary-border not-disabled:active:border-foreground",
        destructive: "border-destructive bg-card text-destructive not-disabled:hover:bg-destructive not-disabled:hover:text-destructive-foreground not-disabled:active:bg-destructive-border",
        outline: "border-input bg-card text-foreground not-disabled:hover:border-foreground not-disabled:active:bg-muted",
        secondary: "border-input bg-card text-foreground not-disabled:hover:border-foreground not-disabled:active:bg-muted",
        ghost: "border-transparent not-disabled:hover:bg-muted not-disabled:active:border-input",
        link: "border-transparent text-primary underline underline-offset-4 not-disabled:hover:text-primary-border",
      },
      // 44px en pantallas táctiles; más compacto con puntero fino y pantalla ancha.
      size: {
        default: "min-h-11 px-4 py-2",
        sm: "min-h-11 px-3 md:min-h-9",
        lg: "min-h-12 px-8 text-base",
        icon: "h-11 w-11 md:h-9 md:w-9",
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
