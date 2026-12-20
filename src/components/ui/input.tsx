import * as React from "react";
import { cn } from "@/lib/utils";

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, type, ...props }, ref) => (
    <input
      type={type}
      className={cn("h-11 w-full rounded-xl border border-[#dfe5dd] bg-white px-3.5 text-sm text-[#26392f] outline-none transition placeholder:text-[#a2aaa2] focus:border-[#719883] focus:ring-4 focus:ring-[#dcebe1] disabled:cursor-not-allowed disabled:opacity-50", className)}
      ref={ref}
      {...props}
    />
  )
);
Input.displayName = "Input";
