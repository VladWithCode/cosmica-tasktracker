import { formatDayShort } from "@/lib/date";
import type { TaskHistoryDay } from "@/types/task";

const headClass = "py-2 pl-2 text-right font-semibold";
const cellClass = "py-2 pl-2 text-right";

/** The same data as the chart, for screen readers and exact numbers. */
export function DaysTable({ days }: { days: TaskHistoryDay[] }) {
    return (
        <table className="w-full text-sm">
            <caption className="sr-only">Resultado de cada día, del más reciente al más antiguo</caption>
            <thead className="text-xs text-muted-foreground">
                <tr>
                    <th className="py-2 text-left font-semibold" scope="col">
                        Día
                    </th>
                    <th className={headClass} scope="col">
                        Completadas
                    </th>
                    <th className={headClass} scope="col">
                        Descartadas
                    </th>
                    <th className={headClass} scope="col">
                        %
                    </th>
                </tr>
            </thead>
            <tbody className="tabular-nums">
                {[...days].reverse().map((day) => (
                    <tr className="border-t border-primary/20" key={day.date}>
                        <th className="py-2 text-left font-medium" scope="row">
                            {formatDayShort(day.date)}
                        </th>
                        <td className={cellClass}>{day.total ? `${day.completed} de ${day.total}` : "—"}</td>
                        <td className={cellClass}>{day.total ? day.dismissed : "—"}</td>
                        <td className={cellClass}>{day.total ? Math.round(day.percentage) : "—"}</td>
                    </tr>
                ))}
            </tbody>
        </table>
    );
}
