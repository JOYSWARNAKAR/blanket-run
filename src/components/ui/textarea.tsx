import * as React from "react";
import { cn } from "@/lib/utils";

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => (
    <textarea
      className={cn("min-h-24 w-full resize-y rounded-xl border border-[#dfe5dd] bg-white px-3.5 py-3 text-sm text-[#26392f] outline-none transition placeholder:text-[#a2aaa2] focus:border-[#719883] focus:ring-4 focus:ring-[#dcebe1] disabled:cursor-not-allowed disabled:opacity-50", className)}
      ref={ref}
      {...props}
    />
  )
);
Textarea.displayName = "Textarea";
