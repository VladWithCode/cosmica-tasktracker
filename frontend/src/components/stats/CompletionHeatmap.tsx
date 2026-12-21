import { useState } from "react";
import { DayReadout, dayLabel } from "@/components/stats/DayReadout";
import { addDays } from "@/lib/date";
import { heatStep } from "@/lib/stats";
import { cn } from "@/lib/utils";
import type { TaskHistoryDay } from "@/types/task";

const stepClass = [
    "border border-border",
    "bg-chart-1/15",
    "bg-chart-1/35",
    "bg-chart-1/60",
    "bg-chart-1/80",
    "bg-chart-1",
];

const rowLabels = ["L", "", "X", "", "V", "", "D"];

/** One column per week, Monday at the top. `from` is a Monday. */
export function CompletionHeatmap({ days, from, to }: { days: TaskHistoryDay[]; from: string; to: string }) {
    const [active, setActive] = useState<TaskHistoryDay | null>(null);
    const byDate = new Map(days.map((day) => [day.date, day]));
    const dates: string[] = [];
    for (let date = from; date <= to; date = addDays(date, 1)) {
        dates.push(date);
    }

    return (
        <figure aria-label="Porcentaje completado por día, de lunes a domingo">
            <DayReadout day={active} />
            <div className="mt-4 flex max-w-lg gap-1.5">
                <div aria-hidden className="grid w-3 shrink-0 grid-rows-7 gap-[3px] text-xs text-muted-foreground">
                    {rowLabels.map((label, index) => (
                        <span className="flex items-center" key={index}>
                            {label}
                        </span>
                    ))}
                </div>
                <div
                    className="grid min-w-0 flex-1 auto-cols-fr grid-flow-col grid-rows-7 gap-[3px]"
                    onPointerLeave={() => setActive(null)}
                >
                    {dates.map((date) => {
                        const day = byDate.get(date) ?? emptyDay(date);
                        return (
                            <button
                                aria-label={dayLabel(day)}
                                className={cn(
                                    "aspect-square rounded-[2px]",
                                    stepClass[heatStep(day.percentage, day.total)],
                                    active?.date === date && "ring-2 ring-foreground",
                                )}
                                key={date}
                                onClick={() => setActive(day)}
                                onFocus={() => setActive(day)}
                                onPointerEnter={() => setActive(day)}
                                type="button"
                            />
                        );
                    })}
                </div>
            </div>
            <div aria-hidden className="mt-3 flex items-center gap-1 text-xs text-muted-foreground">
                0%
                {stepClass.slice(1).map((className) => (
                    <span className={cn("size-3 rounded-[2px]", className)} key={className} />
                ))}
                100%
                <span className={cn("ml-3 size-3 rounded-[2px]", stepClass[0])} />
                Sin misiones
            </div>
        </figure>
    );
}

function emptyDay(date: string): TaskHistoryDay {
    return {
        date,
        total: 0,
        completed: 0,
        pending: 0,
        skipped: 0,
        failed: 0,
        dismissed: 0,
        in_progress: 0,
        percentage: 0,
    };
}
