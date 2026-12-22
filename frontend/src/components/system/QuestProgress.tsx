import { cn } from "@/lib/utils";

interface QuestProgressProps {
    label: string;
    value: number;
    max: number;
    className?: string;
}

export function QuestProgress({ label, value, max, className }: QuestProgressProps) {
    const clamped = Math.min(Math.max(value, 0), max);
    const ratio = max > 0 ? clamped / max : 0;

    return (
        <div className={cn("space-y-1.5", className)}>
            <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="min-w-0 truncate font-medium text-foreground">{label}</span>
                <span className="shrink-0 font-semibold tabular-nums text-primary-text">
                    [{clamped}/{max}]
                </span>
            </div>
            <div
                aria-label={label}
                aria-valuemax={max}
                aria-valuemin={0}
                aria-valuenow={clamped}
                aria-valuetext={`${clamped} de ${max}`}
                className="h-2 overflow-hidden rounded-sm bg-muted"
                role="progressbar"
            >
                <div
                    className="h-full origin-left bg-gradient-to-r from-primary to-glow shadow-glow-sm transition-transform duration-300 ease-out"
                    style={{ transform: `scaleX(${ratio})` }}
                />
            </div>
        </div>
    );
}
