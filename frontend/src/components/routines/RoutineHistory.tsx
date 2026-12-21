import { useQuery } from "@tanstack/react-query";
import { SystemWindow } from "@/components/system/SystemWindow";
import { Facts } from "@/components/system/Facts";
import { formatDayWithoutYear } from "@/lib/date";
import { lastDays } from "@/lib/schedules";
import { taskStatusLabels } from "@/lib/tasks";
import { cn } from "@/lib/utils";
import { getScheduleHistoryOpts } from "@/queries/schedules";
import type { ScheduleHistory } from "@/types/schedule";
import type { TaskStatus } from "@/types/task";

type Outcome = "completed" | "dismissed" | "missed" | "open";

const outcomeOf: Record<TaskStatus, Outcome> = {
    completed: "completed",
    dismissed: "dismissed",
    skipped: "missed",
    failed: "missed",
    pending: "open",
    in_progress: "open",
};

const outcomeClass: Record<Outcome, string> = {
    completed: "border-success bg-success",
    dismissed: "border-muted-foreground bg-muted-foreground/40",
    missed: "border-destructive bg-destructive/25",
    open: "border-primary/60",
};

const legend: Array<[Outcome, string]> = [
    ["completed", "Completada"],
    ["missed", "Omitida o fallida"],
    ["dismissed", "Descartada"],
    ["open", "Pendiente"],
];

const times = (count: number) => (count === 1 ? "1 vez" : `${count} veces`);

export function RoutineHistory({ scheduleId }: { scheduleId: string }) {
    const { data, error, isError } = useQuery(getScheduleHistoryOpts(scheduleId, lastDays(30)));

    return (
        <SystemWindow glow="none" subtitle="Últimos 30 días" title="Historial">
            {isError ? <p className="text-sm text-destructive">{error.message}</p> : null}
            {!data && !isError ? (
                <div
                    aria-label="Cargando datos del Sistema"
                    className="h-28 animate-pulse rounded-sm bg-muted"
                    role="status"
                />
            ) : null}
            {data?.total === 0 ? (
                <p className="text-sm text-muted-foreground">
                    Aún no hay misiones de esta habilidad en este periodo.
                </p>
            ) : null}
            {data && data.total > 0 ? <HistorySummary history={data} /> : null}
        </SystemWindow>
    );
}

function HistorySummary({ history }: { history: ScheduleHistory }) {
    return (
        <div className="space-y-4">
            <Facts
                facts={[
                    ["Racha actual", times(history.current_streak)],
                    ["Mejor racha", times(history.best_streak)],
                    [
                        "Completadas",
                        `${Math.round(history.percentage)}% · ${history.completed} de ${history.total}`,
                    ],
                ]}
            />
            <ol aria-label="Resultado de cada vez" className="flex flex-wrap gap-1.5">
                {history.entries.map((entry) => {
                    const label = `${formatDayWithoutYear(entry.date)}: ${taskStatusLabels[entry.status_level]}`;
                    return (
                        <li key={entry.task_id}>
                            <span
                                aria-label={label}
                                className={cn(
                                    "block size-5 rounded-sm border",
                                    outcomeClass[outcomeOf[entry.status_level]],
                                )}
                                role="img"
                                title={label}
                            />
                        </li>
                    );
                })}
            </ol>
            <ul aria-hidden className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                {legend.map(([outcome, label]) => (
                    <li className="flex items-center gap-1.5" key={outcome}>
                        <span className={cn("size-3 rounded-[2px] border", outcomeClass[outcome])} />
                        {label}
                    </li>
                ))}
            </ul>
        </div>
    );
}
