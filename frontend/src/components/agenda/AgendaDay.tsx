import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AgendaDatePicker } from "@/components/agenda/AgendaDatePicker";
import { SystemError } from "@/components/system/SystemError";
import { SystemWindow } from "@/components/system/SystemWindow";
import { PingDialog } from "@/components/tasks/PingDialog";
import { TaskCard } from "@/components/tasks/TaskCard";
import { currentMinutes, formatDayWithoutYear, todayDateString } from "@/lib/date";
import { isSettled } from "@/lib/tasks";
import { sortTasksForFeed } from "@/lib/taskSort";
import { cn } from "@/lib/utils";
import { useOwnerAccess } from "@/queries/owner";
import { getDayTasksOpts } from "@/queries/tasks";
import type { TaskFeedItem } from "@/types/task";

const hours = Array.from({ length: 24 }, (_, hour) => hour);

interface AgendaDayProps {
    date: string;
    onSelectDate: (date: string) => void;
}

export function AgendaDay({ date, onSelectDate }: AgendaDayProps) {
    const access = useOwnerAccess();
    const { data, error, isError, isPending, refetch } = useQuery(getDayTasksOpts(date, access.ownerId));
    const [pingTask, setPingTask] = useState<TaskFeedItem | null>(null);

    const isToday = date === todayDateString();
    const currentHour = isToday ? Math.floor(currentMinutes() / 60) : null;
    const tasks = data?.feedItems;
    const tasksByHour = useMemo(() => groupByHour(tasks ?? []), [tasks]);
    const unscheduled = tasksByHour.get(null) ?? [];

    const renderTask = (task: TaskFeedItem) => (
        <TaskCard
            canEdit={access.canEdit}
            key={task.id}
            onPing={access.canPing && !isSettled(task.status_level) ? setPingTask : undefined}
            task={task}
        />
    );

    return (
        <main className="min-h-full pb-28">
            <AgendaDatePicker date={date} onSelectDate={onSelectDate} ownerId={access.ownerId} />
            <div className="mx-auto max-w-3xl px-4 pt-4 sm:px-6">
                {isError ? (
                    <SystemError message={error.message} onRetry={() => void refetch()} />
                ) : (
                    <SystemWindow
                        glow="md"
                        subtitle={`${access.name ? `Misiones de ${access.name}` : "Tus misiones"} · ${formatDayWithoutYear(date)}`}
                        title="Itinerario"
                    >
                        {isPending ? (
                            <div aria-label="Cargando datos del Sistema" className="space-y-3" role="status">
                                {[0, 1, 2, 3].map((row) => (
                                    <div className="h-20 animate-pulse rounded-sm bg-muted" key={row} />
                                ))}
                            </div>
                        ) : null}
                        {tasks?.length === 0 ? (
                            <p aria-live="polite" className="py-6 text-center text-lg font-semibold text-foreground">
                                {access.name ? `${access.name} no tiene` : "No hay"} misiones para este día.
                            </p>
                        ) : null}
                        {tasks && tasks.length > 0 ? (
                            <>
                                {unscheduled.length > 0 ? (
                                    <section className="mb-4 space-y-3">
                                        <h3 className="text-xs font-bold uppercase tracking-[0.18em] text-primary-text">
                                            Sin horario
                                        </h3>
                                        {unscheduled.map(renderTask)}
                                    </section>
                                ) : null}
                                <ol aria-label="Misiones por hora">
                                    {hours.map((hour) => {
                                        const hourTasks = tasksByHour.get(hour) ?? [];
                                        return (
                                            <li
                                                className="grid gap-2 border-t border-primary/20 py-2 sm:grid-cols-[3.5rem_1fr]"
                                                key={hour}
                                            >
                                                <span
                                                    className={cn(
                                                        "text-xs tabular-nums",
                                                        hourTasks.length > 0 || hour === currentHour
                                                            ? "font-bold text-primary-text"
                                                            : "text-muted-foreground",
                                                    )}
                                                >
                                                    {String(hour).padStart(2, "0")}:00
                                                    {hour === currentHour ? " · ahora" : null}
                                                </span>
                                                {hourTasks.length > 0 ? (
                                                    <div className="min-w-0 space-y-3">{hourTasks.map(renderTask)}</div>
                                                ) : null}
                                            </li>
                                        );
                                    })}
                                </ol>
                            </>
                        ) : null}
                    </SystemWindow>
                )}
            </div>
            <PingDialog
                onClose={() => setPingTask(null)}
                ownerName={access.name ?? ""}
                task={pingTask}
            />
        </main>
    );
}

function groupByHour(tasks: TaskFeedItem[]) {
    const groups = new Map<number | null, TaskFeedItem[]>();
    for (const task of sortTasksForFeed(tasks)) {
        const hour = task.schedule_start_time ? Number(task.schedule_start_time.split(":")[0]) : null;
        groups.set(hour, [...(groups.get(hour) ?? []), task]);
    }
    return groups;
}
