import { Link } from "@tanstack/react-router";
import { Check, Repeat } from "lucide-react";
import { CounterButtons } from "@/components/tasks/CounterButtons";
import { CounterTaskProgress, isCounterTask } from "@/components/tasks/CounterTaskProgress";
import { TaskActionsMenu } from "@/components/tasks/TaskActionsMenu";
import { TaskStatusLabel } from "@/components/tasks/TaskStatusLabel";
import { useTaskActions } from "@/hooks/useTaskActions";
import { cn } from "@/lib/utils";
import type { TaskFeedItem } from "@/types/task";

const priorityLabels: Record<TaskFeedItem["priority_level"], string> = {
    urgent: "urgente",
    high: "alta",
    medium: "media",
    low: "baja",
};

interface TaskCardProps {
    task: TaskFeedItem;
    canEdit: boolean;
    onPing?: (task: TaskFeedItem) => void;
}

export function TaskCard({ task, canEdit, onPing }: TaskCardProps) {
    const { dismiss, setCount, setStatus, toggle } = useTaskActions(task);
    const isCompleted = task.status_level === "completed";
    const isDismissed = task.status_level === "dismissed";
    const isProblem = task.status_level === "failed" || task.status_level === "skipped";
    const isCounter = isCounterTask(task);
    const targetCount = task.target_count ?? 0;
    const currentCount = task.current_count;

    return (
        <article
            className={cn(
                "relative overflow-hidden rounded-sm border bg-card p-4 pl-5",
                isProblem
                    ? "border-destructive/50"
                    : task.is_required && !isCompleted && !isDismissed
                      ? "border-primary/60 shadow-glow-sm"
                      : "border-primary/25",
            )}
        >
            <div
                aria-hidden
                className={cn("absolute left-0 top-0 h-full w-1", priorityBar(task.priority_level))}
            />
            <div className="flex items-center justify-between gap-3">
                <Link
                    className="min-w-0 flex-1 rounded-sm text-left"
                    params={{ id: task.id }}
                    to="/tasks/$id"
                >
                    <div className="flex flex-wrap items-center gap-2">
                        <h3
                            className={cn(
                                "line-clamp-2 text-base font-semibold text-foreground",
                                (isCompleted || isDismissed) && "text-muted-foreground",
                                isCompleted && "line-through",
                            )}
                        >
                            {task.title}
                        </h3>
                        <span className="sr-only">
                            Prioridad {priorityLabels[task.priority_level]}.
                        </span>
                        {task.is_required ? (
                            <span className="rounded-sm border border-primary/40 px-1.5 py-0.5 text-[0.6875rem] font-bold uppercase tracking-[0.14em] text-primary-text">
                                Obligatoria
                            </span>
                        ) : null}
                        {task.is_required && isProblem ? (
                            <span className="rounded-sm bg-destructive px-1.5 py-0.5 text-[0.6875rem] font-bold uppercase tracking-[0.14em] text-destructive-foreground">
                                Penalización
                            </span>
                        ) : null}
                        {isCounter ? (
                            <span className="inline-flex items-center gap-1 rounded-sm border border-primary/25 px-1.5 py-0.5 text-xs font-semibold tabular-nums text-muted-foreground">
                                <Repeat aria-hidden className="size-3" />[{currentCount}/{targetCount}]
                            </span>
                        ) : null}
                    </div>
                    <p className="mt-1 flex flex-wrap items-center gap-x-3 text-sm tabular-nums text-muted-foreground">
                        <span>{task.schedule_start_time ?? "Sin horario"}</span>
                        {task.status_level === "pending" ? null : (
                            <TaskStatusLabel status={task.status_level} />
                        )}
                    </p>
                </Link>
                <div className="flex shrink-0 items-center gap-1">
                    <button
                        aria-label={
                            isCompleted
                                ? `Marcar ${task.title} como pendiente`
                                : `Completar ${task.title}`
                        }
                        aria-pressed={isCompleted}
                        className={cn(
                            "flex size-11 shrink-0 items-center justify-center rounded-sm border transition-colors duration-150 disabled:cursor-not-allowed",
                            isCompleted
                                ? "border-success bg-success text-success-foreground"
                                : "border-primary/50 text-primary-text hover:bg-secondary disabled:opacity-60",
                        )}
                        disabled={!canEdit}
                        onClick={toggle}
                        type="button"
                    >
                        <Check aria-hidden className={cn("size-5", !isCompleted && "opacity-40")} />
                    </button>
                    <TaskActionsMenu
                        canEdit={canEdit}
                        onDismiss={dismiss}
                        onPing={onPing ? () => onPing(task) : undefined}
                        onStatus={setStatus}
                        task={task}
                    />
                </div>
            </div>
            {isCounter ? (
                <div className="mt-3">
                    <CounterTaskProgress
                        actions={
                            canEdit ? (
                                <CounterButtons
                                    currentCount={currentCount}
                                    onChange={setCount}
                                    targetCount={targetCount}
                                    title={task.title}
                                />
                            ) : null
                        }
                        category={task.category}
                        compact
                        currentCount={currentCount}
                        description={task.description}
                        frequencyConfig={task.frequency_config}
                        status={task.status_level}
                        targetCount={targetCount}
                        title={task.title}
                    />
                </div>
            ) : null}
        </article>
    );
}

function priorityBar(priority: TaskFeedItem["priority_level"]) {
    switch (priority) {
        case "urgent":
            return "bg-destructive";
        case "high":
            return "bg-warning";
        case "medium":
            return "bg-primary";
        case "low":
        default:
            return "bg-muted-foreground/40";
    }
}
