import { useMemo, type ReactNode } from "react";
import { GlassWater, Square } from "lucide-react";
import { cn } from "@/lib/utils";
import type { TaskStatus } from "@/types/task";

interface CounterTaskProgressProps {
    /** Controls shown next to the percentage. */
    actions?: ReactNode;
    category?: string | null;
    currentCount: number;
    /** Compact variant uses a thinner footprint for cards on /tasks. */
    compact?: boolean;
    description?: string | null;
    frequencyConfig?: Record<string, unknown> | null;
    status?: TaskStatus;
    targetCount: number | null | undefined;
    title?: string | null;
}

const MAX_VISUAL_UNITS = 16;
const WATER_KEYWORDS = [
    "agua",
    "water",
    "hidrat",
    "hydration",
    "hydrate",
    "bebida",
    "drink",
    "bebe",
];

export function isCounterTask(task: { target_count?: number | null; targetCount?: number | null }) {
    const target = task.target_count ?? task.targetCount;
    return typeof target === "number" && target > 0;
}

interface WaterCounterInput {
    category?: string | null;
    description?: string | null;
    frequencyConfig?: Record<string, unknown> | null;
    title?: string | null;
}

/**
 * Water routines carry `waterUnit` or `waterReminder` in their config. Counters
 * created without the water preset have neither, so their words decide.
 */
export function isWaterCounter(input: WaterCounterInput) {
    const config = input.frequencyConfig ?? {};
    if ("waterUnit" in config || "waterReminder" in config) {
        return true;
    }
    const haystack = [input.title, input.category, input.description]
        .filter((value): value is string => typeof value === "string" && value.length > 0)
        .map((value) => value.toLowerCase())
        .join(" ");
    if (!haystack) {
        return false;
    }
    return WATER_KEYWORDS.some((keyword) => haystack.includes(keyword));
}

function usesLiters(input: WaterCounterInput) {
    const unit = input.frequencyConfig?.waterUnit;
    if (typeof unit === "string" && unit) {
        return unit !== "vasos";
    }
    return [input.description, input.title, input.category].some((field) =>
        field?.toLowerCase().includes("litro"),
    );
}

export function CounterTaskProgress({
    actions,
    category,
    currentCount,
    compact = false,
    description,
    frequencyConfig,
    status,
    targetCount,
    title,
}: CounterTaskProgressProps) {
    const water = useMemo(
        () => isWaterCounter({ category, description, frequencyConfig, title }),
        [category, description, frequencyConfig, title],
    );

    const normalizedTarget = targetCount && targetCount > 0 ? targetCount : 0;
    const safeCurrent =
        normalizedTarget > 0 ? Math.max(0, Math.min(currentCount, normalizedTarget)) : 0;
    const visualUnits = useMemo(() => {
        const units: Array<{ filled: boolean }> = [];
        if (normalizedTarget <= 0) {
            return units;
        }
        if (normalizedTarget <= MAX_VISUAL_UNITS) {
            for (let index = 0; index < normalizedTarget; index += 1) {
                units.push({ filled: index < safeCurrent });
            }
            return units;
        }
        // Compact representation when target is huge: show MAX_VISUAL_UNITS slots,
        // each slot represents ceil(targetCount / MAX_VISUAL_UNITS) raw units and
        // gets filled proportionally to currentCount.
        const filledSlots = Math.round((safeCurrent / normalizedTarget) * MAX_VISUAL_UNITS);
        for (let index = 0; index < MAX_VISUAL_UNITS; index += 1) {
            units.push({ filled: index < filledSlots });
        }
        return units;
    }, [safeCurrent, normalizedTarget]);

    if (normalizedTarget <= 0) {
        return null;
    }

    const percentage = (safeCurrent * 100) / normalizedTarget;
    const taskCompleted = status === "completed" || safeCurrent >= normalizedTarget;
    const visualLimit = Math.min(normalizedTarget, MAX_VISUAL_UNITS);

    const usesLitros = water && usesLiters({ category, description, frequencyConfig, title });
    const UnitIcon = water ? GlassWater : Square;
    const unitLabel = water ? (usesLitros ? "Litro" : "Vaso") : "Unidad";
    const summaryLabel = water ? (usesLitros ? "litros" : "vasos") : "unidades";

    return (
        <section
            aria-label={`Progreso del contador: ${safeCurrent} de ${normalizedTarget} ${summaryLabel}`}
            className={cn(
                "rounded-sm border border-primary/25 bg-background/60",
                compact ? "p-3" : "p-4",
            )}
            role="group"
        >
            <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                    <p className="text-xs font-bold uppercase tracking-[0.18em] text-muted-foreground">
                        {water ? "Hidratación" : "Objetivo"}
                    </p>
                    <p
                        aria-live="polite"
                        className={cn(
                            "font-bold tabular-nums text-foreground",
                            compact ? "mt-1 text-base" : "mt-1 text-xl",
                        )}
                    >
                        {safeCurrent}
                        <span className="text-muted-foreground">/{normalizedTarget}</span>
                        <span
                            className={cn(
                                "ml-2 font-semibold text-muted-foreground",
                                compact ? "text-xs" : "text-sm",
                            )}
                        >
                            {summaryLabel}
                        </span>
                    </p>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                    <span
                        className={cn(
                            "text-sm font-bold tabular-nums",
                            taskCompleted ? "text-success" : "text-primary-text",
                        )}
                    >
                        {Math.round(percentage)}%
                    </span>
                    {actions}
                </div>
            </div>

            <ul
                aria-hidden={false}
                className={cn(
                    "mt-3 grid gap-1.5",
                    compact ? "grid-cols-8" : "grid-cols-8 sm:grid-cols-12",
                )}
            >
                {visualUnits.map((unit, index) => (
                    <li
                        aria-label={`${unitLabel} ${index + 1}: ${unit.filled ? "completada" : "pendiente"}`}
                        className={cn(
                            "flex aspect-square items-center justify-center rounded-sm border transition-colors duration-150",
                            unit.filled
                                ? "border-primary/50 bg-primary/10 text-primary-text"
                                : "border-border text-muted-foreground/50",
                        )}
                        key={index}
                    >
                        <UnitIcon
                            aria-hidden
                            className={cn(
                                compact ? "size-4" : "size-5",
                                unit.filled && !water && "fill-current",
                            )}
                        />
                    </li>
                ))}
            </ul>

            {normalizedTarget > visualLimit ? (
                <p
                    className={cn(
                        "mt-2 text-xs text-muted-foreground",
                    )}
                >
                    Mostrando resumen visual de {normalizedTarget} {summaryLabel}.
                </p>
            ) : null}
        </section>
    );
}
