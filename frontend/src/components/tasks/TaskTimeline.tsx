import { useMemo } from "react";
import { AlarmClock, CheckCheck, Clock, EyeOff, Play, TriangleAlert } from "lucide-react";
import { currentMinutes, minutesOfDay } from "@/lib/date";
import { isSettled, sortTasksByStart, taskStatusLabels } from "@/lib/tasks";
import { cn } from "@/lib/utils";
import type { TaskFeedItem } from "@/types/task";

type TimelineTaskState = "completed" | "closed" | "dismissed" | "active" | "upcoming";

export function TaskTimeline({ tasks }: { tasks: TaskFeedItem[] }) {
    const sortedTasks = useMemo(() => sortTasksByStart(tasks), [tasks]);
    const activeTaskId = useMemo(() => getActiveTaskId(sortedTasks, currentMinutes()), [sortedTasks]);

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
    task: TaskFeedItem;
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
                    state === "dismissed" && "border-border",
                    state === "closed" && "border-destructive/50",
                    state === "active" && "border-primary shadow-glow-md",
                    state === "upcoming" && "border-primary/30",
                )}
            >
                <div className="flex items-start justify-between gap-3">
                    <h3
                        className={cn(
                            "min-w-0 text-base font-semibold text-foreground",
                            isSettled(task.status_level) && "text-muted-foreground",
                            state === "completed" && "line-through",
                            state === "active" && "text-primary-text",
                        )}
                    >
                        {task.title}
                    </h3>
                    <span className="shrink-0 text-sm font-semibold tabular-nums text-muted-foreground">
                        {task.schedule_start_time ?? "Sin horario"}
                    </span>
                </div>
                {state === "completed" ? (
                    <p className="mt-2 text-xs font-bold uppercase tracking-[0.18em] text-success">
                        Completada
                    </p>
                ) : null}
                {state === "closed" ? (
                    <p className="mt-2 text-xs font-bold uppercase tracking-[0.18em] text-destructive">
                        {taskStatusLabels[task.status_level]}
                    </p>
                ) : null}
                {state === "dismissed" ? (
                    <p className="mt-2 text-xs font-bold uppercase tracking-[0.18em] text-muted-foreground">
                        {taskStatusLabels.dismissed}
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
                state === "dismissed" && "border-border text-muted-foreground",
                state === "active" && "border-primary bg-primary text-primary-foreground shadow-glow-md",
                state === "upcoming" && "border-primary/30 text-muted-foreground",
            )}
        >
            {state === "completed" ? <CheckCheck className="size-5" /> : null}
            {state === "closed" ? <TriangleAlert className="size-4" /> : null}
            {state === "dismissed" ? <EyeOff className="size-4" /> : null}
            {state === "active" ? <Play className="size-5 fill-current" /> : null}
            {state === "upcoming" ? <Clock className="size-4" /> : null}
        </div>
    );
}

function getTaskState(task: TaskFeedItem, activeTaskId: string | null): TimelineTaskState {
    if (task.status_level === "completed" || task.status_level === "dismissed") {
        return task.status_level;
    }
    if (isSettled(task.status_level)) {
        return "closed";
    }
    return task.id === activeTaskId ? "active" : "upcoming";
}

/** A started task wins, then one whose window is open, then a late one, then the next one. */
function getActiveTaskId(tasks: TaskFeedItem[], now: number) {
    const open = tasks.filter((task) => !isSettled(task.status_level));
    const due = open.filter(
        (task) => task.schedule_start_time && minutesOfDay(task.schedule_start_time) <= now,
    );
    const active =
        open.find((task) => task.status_level === "in_progress") ??
        due.find((task) => !task.schedule_end_time || now <= minutesOfDay(task.schedule_end_time)) ??
        due[0] ??
        open[0];
    return active?.id ?? null;
}

function getLateMinutes(task: TaskFeedItem, state: TimelineTaskState) {
    if (state !== "active" || task.status_level === "in_progress" || !task.schedule_start_time) {
        return null;
    }
    const minutes = currentMinutes() - minutesOfDay(task.schedule_start_time);
    return minutes > 0 ? minutes : null;
}
