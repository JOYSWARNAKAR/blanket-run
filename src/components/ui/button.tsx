import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 active:scale-[.98]",
  {
    variants: {
      variant: {
        default: "bg-[#244c40] text-white shadow-sm hover:bg-[#1c3d33] focus-visible:ring-[#8eb5a5]",
        secondary: "bg-[#edf2ed] text-[#244c40] hover:bg-[#e2ebe4] focus-visible:ring-[#8eb5a5]",
        outline: "border border-[#dce4dc] bg-white text-[#34443b] hover:bg-[#f4f7f3] focus-visible:ring-[#8eb5a5]",
        ghost: "text-[#53645a] hover:bg-[#edf2ed] hover:text-[#244c40]",
        danger: "bg-[#fff0ed] text-[#b44d3e] hover:bg-[#ffe3dd] focus-visible:ring-[#eab1a5]",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-8 rounded-lg px-3 text-xs",
        lg: "h-12 rounded-xl px-5 text-sm",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return <Comp ref={ref} className={cn(buttonVariants({ variant, size }), className)} {...props} />;
  }
);
Button.displayName = "Button";
