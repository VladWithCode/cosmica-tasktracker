import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const toneClass = {
    primary: "border-primary/40 text-primary-text",
    alert: "border-destructive/50 text-destructive",
    muted: "border-border text-muted-foreground",
};

export function Chip({ children, tone = "primary" }: { children: ReactNode; tone?: keyof typeof toneClass }) {
    return (
        <span
            className={cn(
                "rounded-sm border px-1.5 py-0.5 text-[0.6875rem] font-bold uppercase tracking-[0.14em]",
                toneClass[tone],
            )}
        >
            {children}
        </span>
    );
}
