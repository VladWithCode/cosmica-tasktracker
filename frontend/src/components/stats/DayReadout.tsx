import { formatDayWithoutYear } from "@/lib/date";
import type { TaskHistoryDay } from "@/types/task";

/** The result of a day in words, e.g. "60%, 3 de 5 completadas, 1 descartada". */
export function dayResult(day: TaskHistoryDay): string {
    if (day.total === 0) {
        return "sin misiones";
    }
    const parts = [`${Math.round(day.percentage)}%`, `${day.completed} de ${day.total} completadas`];
    if (day.dismissed > 0) {
        parts.push(`${day.dismissed} ${day.dismissed === 1 ? "descartada" : "descartadas"}`);
    }
    return parts.join(", ");
}

export function dayLabel(day: TaskHistoryDay): string {
    return `${formatDayWithoutYear(day.date)}: ${dayResult(day)}`;
}

/** Detail of the chosen day. It has a fixed place, so a finger never covers it. */
export function DayReadout({ day }: { day: TaskHistoryDay | null }) {
    return (
        <p className="min-h-10 text-sm text-muted-foreground">
            {day ? (
                <>
                    <span className="font-semibold text-foreground">{dayResult(day)}</span>
                    <br />
                    {formatDayWithoutYear(day.date)}
                </>
            ) : (
                "Elige un día para ver su detalle."
            )}
        </p>
    );
}
