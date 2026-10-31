import { useMemo } from "react";
import { AlarmClock, CheckCheck, Clock, Play, TriangleAlert } from "lucide-react";
import type { TTask } from "@/lib/schemas/task";
import { cn } from "@/lib/utils";

type TimelineTaskState = "completed" | "closed" | "active" | "upcoming";

export function TaskTimeline({ tasks }: { tasks: TTask[] }) {
    const sortedTasks = useMemo(() => sortTasksByTime(tasks), [tasks]);
    const activeTaskId = useMemo(() => getActiveTaskId(sortedTasks, new Date()), [sortedTasks]);

    return (
        <ol
            aria-label="Línea de tiempo de las misiones de hoy"
            className="relative space-y-4 before:absolute before:bottom-2 before:left-5 before:top-2 before:w-px before:bg-primary/30"
        >
            {sortedTasks.map((task) => {
                const state = getTaskState(task, activeTaskId);
                return (
                    <TimelineItem
                        key={task.id}
                        lateMinutes={getLateMinutes(task, state)}
                        state={state}
                        task={task}
                    />
                );
            })}
        </ol>
    );
}

function TimelineItem({
    task,
    state,
    lateMinutes,
}: {
    task: TTask;
    state: TimelineTaskState;
    lateMinutes: number | null;
}) {
    return (
        <li className="relative flex items-start gap-4">
            <TimelineMarker state={state} />
            <div
                className={cn(
                    "min-w-0 flex-1 rounded-sm border bg-card p-4",
                    state === "completed" && "border-border",
                    state === "closed" && "border-destructive/50",
                    state === "active" && "border-primary shadow-glow-md",
                    state === "upcoming" && "border-primary/30",
                )}
            >
                <div className="flex items-start justify-between gap-3">
                    <h3
                        className={cn(
                            "min-w-0 text-base font-semibold text-foreground",
                            (state === "completed" || state === "closed") && "text-muted-foreground",
                            state === "completed" && "line-through",
                            state === "active" && "text-primary-text",
                        )}
                    >
                        {task.title}
                    </h3>
                    <span className="shrink-0 text-sm font-semibold tabular-nums text-muted-foreground">
                        {formatTaskTime(task)}
                    </span>
                </div>
                {state === "completed" ? (
                    <p className="mt-2 text-xs font-bold uppercase tracking-[0.18em] text-success">
                        Completada
                    </p>
                ) : null}
                {state === "closed" ? (
                    <p className="mt-2 text-xs font-bold uppercase tracking-[0.18em] text-destructive">
                        {task.status === "skipped" ? "Omitida" : "Fallida"}
                    </p>
                ) : null}
                {state === "active" ? (
                    <p className="mt-2 text-xs font-bold uppercase tracking-[0.18em] text-primary-text">
                        Misión en curso
                    </p>
                ) : null}
                {lateMinutes !== null ? (
                    <p className="mt-2 flex w-fit items-center gap-2 rounded-sm border border-warning/40 px-2 py-1 text-xs font-semibold text-warning">
                        <AlarmClock aria-hidden className="size-4" />
                        {lateMinutes} min de retraso
                    </p>
                ) : null}
            </div>
        </li>
    );
}

function TimelineMarker({ state }: { state: TimelineTaskState }) {
    return (
        <div
            aria-hidden
            className={cn(
                "relative z-10 flex size-10 shrink-0 items-center justify-center rounded-sm border bg-card",
                state === "completed" && "border-success/60 text-success",
                state === "closed" && "border-destructive/60 text-destructive",
                state === "active" && "border-primary bg-primary text-primary-foreground shadow-glow-md",
                state === "upcoming" && "border-primary/30 text-muted-foreground",
            )}
        >
            {state === "completed" ? <CheckCheck className="size-5" /> : null}
            {state === "closed" ? <TriangleAlert className="size-4" /> : null}
            {state === "active" ? <Play className="size-5 fill-current" /> : null}
            {state === "upcoming" ? <Clock className="size-4" /> : null}
        </div>
    );
}

function sortTasksByTime(tasks: TTask[]) {
    return [...tasks].sort((first, second) => {
        return getSortTime(first).getTime() - getSortTime(second).getTime();
    });
}

function getSortTime(task: TTask) {
    return task.startTime ?? task.date ?? task.createdAt;
}

function isTaskCompleted(task: TTask) {
    return task.status === "completed" || task.completedAt !== null;
}

function isTaskClosed(task: TTask) {
    return isTaskCompleted(task) || task.status === "failed" || task.status === "skipped";
}

function getTaskState(task: TTask, activeTaskId: string | null): TimelineTaskState {
    if (isTaskCompleted(task)) {
        return "completed";
    }

    if (isTaskClosed(task)) {
        return "closed";
    }

    if (task.id === activeTaskId) {
        return "active";
    }

    return "upcoming";
}

function getActiveTaskId(tasks: TTask[], now: Date) {
    const runningTask = tasks.find((task) => {
        if (isTaskClosed(task) || task.startTime === null) {
            return false;
        }

        const startsAt = task.startTime.getTime();
        const endsAt = task.endTime?.getTime() ?? Number.POSITIVE_INFINITY;
        const currentTime = now.getTime();

        return startsAt <= currentTime && currentTime <= endsAt;
    });

    if (runningTask) {
        return runningTask.id;
    }

    const lateTask = tasks.find((task) => {
        return !isTaskClosed(task) && task.startTime !== null && task.startTime.getTime() <= now.getTime();
    });

    if (lateTask) {
        return lateTask.id;
    }

    return tasks.find((task) => !isTaskClosed(task))?.id ?? null;
}

function getLateMinutes(task: TTask, state: TimelineTaskState) {
    if (state !== "active" || task.startTime === null) {
        return null;
    }

    const minutes = Math.floor((Date.now() - task.startTime.getTime()) / 60000);
    return minutes > 0 ? minutes : null;
}

function formatTaskTime(task: TTask) {
    if (task.startTime === null) {
        return "Sin horario";
    }

    return task.startTime.toLocaleTimeString("es-MX", {
        hour: "2-digit",
        minute: "2-digit",
    });
}
