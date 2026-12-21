import { cn } from "@/lib/utils";

export function Avatar({ name, className }: { name: string; className?: string }) {
    const initials = name
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map((word) => word[0]!.toUpperCase())
        .join("");

    return (
        <span
            aria-hidden
            className={cn(
                "flex size-11 shrink-0 items-center justify-center rounded-sm border border-primary/40 bg-secondary font-display text-sm font-bold text-primary-text",
                className,
            )}
        >
            {initials}
        </span>
    );
}
