import { Link } from "@tanstack/react-router";
import { Check, CheckCheck, EyeOff, Minus, Play, Plus, Repeat, TriangleAlert } from "lucide-react";
import { CounterTaskProgress, isCounterTask } from "@/components/tasks/CounterTaskProgress";
import { TaskActionsMenu } from "@/components/tasks/TaskActionsMenu";
import { useTaskActions } from "@/hooks/useTaskActions";
import { taskStatusLabels } from "@/lib/tasks";
import { cn } from "@/lib/utils";
import type { TaskFeedItem } from "@/types/task";

const priorityLabels: Record<TaskFeedItem["priority_level"], string> = {
    urgent: "urgente",
    high: "alta",
    medium: "media",
    low: "baja",
};

const counterButtonClass =
    "flex size-11 shrink-0 items-center justify-center rounded-sm border border-primary/40 text-primary-text transition-colors duration-150 hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-40";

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
                        <StatusLabel status={task.status_level} />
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
                                <div className="flex gap-2">
                                    <button
                                        aria-label={`Restar uno a ${task.title}`}
                                        className={counterButtonClass}
                                        disabled={currentCount <= 0}
                                        onClick={() => setCount(currentCount - 1)}
                                        type="button"
                                    >
                                        <Minus aria-hidden className="size-4" />
                                    </button>
                                    <button
                                        aria-label={`Sumar uno a ${task.title}`}
                                        className={counterButtonClass}
                                        disabled={currentCount >= targetCount}
                                        onClick={() => setCount(currentCount + 1)}
                                        type="button"
                                    >
                                        <Plus aria-hidden className="size-4" />
                                    </button>
                                </div>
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

function StatusLabel({ status }: { status: TaskFeedItem["status_level"] }) {
    if (status === "pending") {
        return null;
    }

    const { className, icon: Icon } = {
        in_progress: { className: "text-primary-text", icon: Play },
        completed: { className: "text-success", icon: CheckCheck },
        skipped: { className: "text-destructive", icon: TriangleAlert },
        failed: { className: "text-destructive", icon: TriangleAlert },
        dismissed: { className: "text-muted-foreground", icon: EyeOff },
    }[status];

    return (
        <span
            className={cn(
                "inline-flex items-center gap-1 text-xs font-bold uppercase tracking-[0.14em]",
                className,
            )}
        >
            <Icon aria-hidden className="size-3.5" />
            {taskStatusLabels[status]}
        </span>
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
