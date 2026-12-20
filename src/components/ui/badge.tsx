import * as React from "react";
import { cn } from "@/lib/utils";

type BadgeTone = "open" | "claimed" | "delivered" | "urgent" | "normal" | "low" | "muted";
const tones: Record<BadgeTone, string> = {
  open: "bg-[#e9f3ec] text-[#286348] ring-[#d6e8dc]",
  claimed: "bg-[#fff4df] text-[#93600c] ring-[#f4e4c3]",
  delivered: "bg-[#e9eef8] text-[#4f6596] ring-[#dce4f3]",
  urgent: "bg-[#fff0ed] text-[#b34c3c] ring-[#f4d8d2]",
  normal: "bg-[#f2f3ed] text-[#677265] ring-[#e5e8df]",
  low: "bg-[#f2f3ed] text-[#677265] ring-[#e5e8df]",
  muted: "bg-[#f4f5f2] text-[#737d75] ring-[#e7e9e4]",
};

export function Badge({ className, tone = "muted", ...props }: React.HTMLAttributes<HTMLSpanElement> & { tone?: BadgeTone }) {
  return <span className={cn("inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold capitalize ring-1 ring-inset", tones[tone], className)} {...props} />;
}
