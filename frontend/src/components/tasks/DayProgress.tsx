import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { summarizeDay } from "@/lib/tasks";
import { cn } from "@/lib/utils";
import type { TaskFeedItem } from "@/types/task";

export function DayProgress({ tasks }: { tasks: TaskFeedItem[] }) {
    const day = summarizeDay(tasks);
    const isCompleteDay = day.total > 0 && day.completed === day.total;
    useDailyQuestClearedNotice(isCompleteDay);

    if (day.total === 0) {
        return null;
    }

    return (
        <section aria-label="Progreso de la misión diaria" className="mb-5">
            <div className="flex items-end justify-between gap-4">
                <div>
                    <p className="text-xs font-bold uppercase tracking-[0.18em] text-muted-foreground">
                        Progreso
                    </p>
                    <p className="mt-1 text-2xl font-bold tabular-nums text-foreground">
                        {day.completed}
                        <span className="text-muted-foreground">/{day.total}</span>
                        <span className="ml-2 text-sm font-semibold text-muted-foreground">
                            completadas
                        </span>
                    </p>
                </div>
                <span
                    className={cn(
                        "text-3xl font-bold tabular-nums",
                        isCompleteDay ? "text-success" : "text-primary-text",
                    )}
                >
                    {day.percentage}%
                </span>
            </div>
            <div
                aria-label="Progreso de la misión diaria"
                aria-valuemax={100}
                aria-valuemin={0}
                aria-valuenow={day.percentage}
                className="mt-3 h-2 overflow-hidden rounded-sm bg-muted"
                role="progressbar"
            >
                <div
                    className={cn(
                        "h-full origin-left transition-transform duration-300 ease-out",
                        isCompleteDay
                            ? "bg-success [--glow:var(--success)] shadow-glow-sm"
                            : "bg-gradient-to-r from-primary to-glow shadow-glow-sm",
                    )}
                    style={{ transform: `scaleX(${day.percentage / 100})` }}
                />
            </div>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                {day.required > 0 ? (
                    <span className="font-semibold text-foreground">
                        Obligatorias {day.requiredCompleted}/{day.required}
                    </span>
                ) : null}
                {day.pending > 0 ? <span>{day.pending} pendientes</span> : null}
                {day.in_progress > 0 ? <span>{day.in_progress} en curso</span> : null}
                {day.skipped > 0 ? <span className="text-destructive">{day.skipped} omitidas</span> : null}
                {day.failed > 0 ? <span className="text-destructive">{day.failed} fallidas</span> : null}
                {day.dismissed > 0 ? <span>{day.dismissed} descartadas</span> : null}
                {isCompleteDay ? (
                    <span className="font-semibold text-success">Misión diaria completada.</span>
                ) : null}
            </div>
        </section>
    );
}

function useDailyQuestClearedNotice(isCompleteDay: boolean) {
    const previous = useRef(isCompleteDay);

    useEffect(() => {
        if (!previous.current && isCompleteDay) {
            toast.success("Misión diaria completada. Buen trabajo, Jugador.");
        }
        previous.current = isCompleteDay;
    }, [isCompleteDay]);
}
