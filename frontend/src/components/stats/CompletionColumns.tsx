import { useState } from "react";
import { DayReadout, dayLabel } from "@/components/stats/DayReadout";
import { parseDateString } from "@/lib/date";
import { cn } from "@/lib/utils";
import type { TaskHistoryDay } from "@/types/task";

const ticks = [100, 50, 0];

export function CompletionColumns({ days }: { days: TaskHistoryDay[] }) {
    const [active, setActive] = useState<TaskHistoryDay | null>(null);
    const isDense = days.length > 10;
    const hasDismissed = days.some((day) => day.dismissed > 0);

    return (
        <figure aria-label="Porcentaje completado por día">
            <DayReadout day={active} />
            {hasDismissed ? (
                <div className="mt-2 flex gap-4 text-xs text-muted-foreground">
                    <LegendItem className="bg-chart-1" label="Completadas" />
                    <LegendItem className="bg-chart-2" label="Descartadas" />
                </div>
            ) : null}
            <div className="mt-4 flex gap-2">
                <div aria-hidden className="relative h-40 w-9 shrink-0 text-right text-xs tabular-nums text-muted-foreground">
                    {ticks.map((tick) => (
                        <span className="absolute right-0 -translate-y-1/2" key={tick} style={{ top: `${100 - tick}%` }}>
                            {tick}%
                        </span>
                    ))}
                </div>
                <div className="relative h-40 min-w-0 flex-1" onPointerLeave={() => setActive(null)}>
                    {ticks.map((tick) => (
                        <span
                            aria-hidden
                            className="absolute inset-x-0 h-px bg-border"
                            key={tick}
                            style={{ top: `${100 - tick}%` }}
                        />
                    ))}
                    <div className="absolute inset-0 flex">
                        {days.map((day) => (
                            <button
                                aria-label={dayLabel(day)}
                                className={cn(
                                    "flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-0.5 px-px",
                                    active?.date === day.date && "bg-secondary",
                                )}
                                key={day.date}
                                onClick={() => setActive(day)}
                                onFocus={() => setActive(day)}
                                onPointerEnter={() => setActive(day)}
                                type="button"
                            >
                                {day.dismissed > 0 ? (
                                    <span
                                        className="w-full max-w-6 rounded-t-sm bg-chart-2"
                                        style={{ height: `${(day.dismissed * 100) / day.total}%` }}
                                    />
                                ) : null}
                                {day.completed > 0 ? (
                                    <span
                                        className={cn(
                                            "w-full max-w-6 bg-chart-1",
                                            day.dismissed === 0 && "rounded-t-sm",
                                        )}
                                        style={{ height: `${day.percentage}%` }}
                                    />
                                ) : null}
                            </button>
                        ))}
                    </div>
                </div>
            </div>
            <div aria-hidden className="ml-11 mt-1.5 flex text-xs tabular-nums text-muted-foreground">
                {days.map((day) => {
                    const dayOfMonth = parseDateString(day.date).getDate();
                    return (
                        <span className="flex w-0 flex-1 justify-center" key={day.date}>
                            {!isDense || dayOfMonth % 5 === 0 ? dayOfMonth : null}
                        </span>
                    );
                })}
            </div>
        </figure>
    );
}

function LegendItem({ className, label }: { className: string; label: string }) {
    return (
        <span className="flex items-center gap-1.5">
            <span aria-hidden className={cn("size-3 rounded-[2px]", className)} />
            {label}
        </span>
    );
}
