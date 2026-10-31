import { useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate, useRouter } from "@tanstack/react-router";
import {
    Check,
    CheckCheck,
    ChevronDown,
    ChevronUp,
    CircleCheck,
    Loader2,
    Plus,
    Repeat,
    TriangleAlert,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/layout/AppShell";
import { SystemWindow } from "@/components/system/SystemWindow";
import {
    CounterTaskProgress,
    isCounterTask,
} from "@/components/tasks/CounterTaskProgress";
import { DayProgress } from "@/components/tasks/DayProgress";
import { TaskTimeline } from "@/components/tasks/TaskTimeline";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { sortTasksForFeed } from "@/lib/taskSort";
import {
    getTodayTasksOpts,
    useCompleteTask,
    useIncrementTaskCount,
} from "@/queries/tasks";
import type { TaskFeedItem } from "@/types/task";

type TasksView = "lista" | "linea";

export const Route = createFileRoute("/tasks/")({
    component: RouteComponent,
    validateSearch: (search: Record<string, unknown>): { vista?: "linea" } =>
        search.vista === "linea" ? { vista: "linea" } : {},
});

interface HourBucketData {
    hour: number | null;
    label: string;
    tasks: TaskFeedItem[];
}

function RouteComponent() {
    const { vista } = Route.useSearch();
    const navigate = useNavigate({ from: "/tasks/" });
    const { data, error, isError, isLoading, refetch } = useQuery(getTodayTasksOpts);
    const tasks = data?.feedItems ?? [];
    const buckets = useMemo(() => buildBuckets(tasks), [tasks]);
    const view: TasksView = vista ?? "lista";

    const changeView = (next: string) => {
        void navigate({ search: next === "linea" ? { vista: "linea" } : {} });
    };

    return (
        <AppShell title="Misiones">
            <main className="mx-auto min-h-full max-w-3xl px-4 pb-36 pt-6 sm:px-6">
                {isError ? (
                    <SystemWindow title="Error" variant="alert" badge>
                        <p className="text-foreground">El Sistema no respondió.</p>
                        <p className="mt-1 text-sm text-muted-foreground">
                            {error?.message || "No se pudieron cargar las misiones."}
                        </p>
                        <button
                            className="mt-4 flex h-11 items-center rounded-sm border border-destructive/60 px-4 text-sm font-semibold text-destructive transition-colors duration-150 hover:bg-destructive/10"
                            onClick={() => void refetch()}
                            type="button"
                        >
                            Reintentar
                        </button>
                    </SystemWindow>
                ) : (
                    <SystemWindow
                        badge
                        glow="md"
                        subtitle={`Misiones de hoy · ${formatToday()}`}
                        title="Misión diaria"
                    >
                        <DayProgress />
                        {isLoading ? <TasksLoadingState /> : null}
                        {!isLoading && tasks.length === 0 ? <TasksEmptyState /> : null}
                        {!isLoading && tasks.length > 0 ? (
                            <Tabs onValueChange={changeView} value={view}>
                                <TabsList
                                    aria-label="Vista de misiones"
                                    className="grid h-11 w-full grid-cols-2 rounded-sm border border-primary/30 bg-muted p-1"
                                >
                                    <TabsTrigger
                                        className="h-full rounded-sm text-sm font-semibold text-muted-foreground data-[state=active]:bg-card data-[state=active]:text-primary-text data-[state=active]:shadow-glow-sm"
                                        value="lista"
                                    >
                                        Lista
                                    </TabsTrigger>
                                    <TabsTrigger
                                        className="h-full rounded-sm text-sm font-semibold text-muted-foreground data-[state=active]:bg-card data-[state=active]:text-primary-text data-[state=active]:shadow-glow-sm"
                                        value="linea"
                                    >
                                        Línea de tiempo
                                    </TabsTrigger>
                                </TabsList>
                                <TabsContent className="mt-4 space-y-4" value="lista">
                                    {buckets.map((bucket) => (
                                        <HourBucket
                                            bucket={bucket}
                                            key={bucket.hour === null ? "unscheduled" : bucket.hour}
                                        />
                                    ))}
                                </TabsContent>
                                <TabsContent className="mt-4" value="linea">
                                    <TaskTimeline tasks={data?.tasks ?? []} />
                                </TabsContent>
                            </Tabs>
                        ) : null}
                    </SystemWindow>
                )}
            </main>
        </AppShell>
    );
}

function HourBucket({ bucket }: { bucket: HourBucketData }) {
    const [isExpanded, setIsExpanded] = useState(false);
    const [showAllModal, setShowAllModal] = useState(false);
    const sortedTasks = useMemo(() => sortTasksForFeed(bucket.tasks), [bucket.tasks]);
    const visibleTasks = isExpanded ? sortedTasks.slice(0, 5) : [nextPendingTask(sortedTasks)];
    const currentHour = new Date().getHours();
    const isCurrentHour = bucket.hour === currentHour;
    const allComplete = sortedTasks.every((task) => task.status_level === "completed");
    const ExpandIcon = isExpanded ? ChevronUp : ChevronDown;

    return (
        <article className="grid gap-2 sm:grid-cols-[5rem_1fr] sm:gap-4">
            <button
                aria-expanded={isExpanded}
                aria-label={`${isExpanded ? "Contraer" : "Expandir"} misiones de ${bucket.label}`}
                className={cn(
                    "flex min-h-11 items-center justify-between gap-2 rounded-sm border bg-card px-3 transition-colors duration-150 hover:bg-secondary sm:min-h-20 sm:flex-col sm:justify-center sm:p-2",
                    isCurrentHour
                        ? "border-primary text-primary-text shadow-glow-sm"
                        : "border-primary/25 text-muted-foreground",
                )}
                onClick={() => setIsExpanded((current) => !current)}
                type="button"
            >
                <span className="text-sm font-bold tabular-nums">{bucket.label}</span>
                <ExpandIcon aria-hidden className="size-4 sm:mt-1" />
            </button>
            <div className="min-w-0 space-y-3">
                {!isExpanded && allComplete ? <CompletedHourCard /> : null}
                {!isExpanded && !allComplete && visibleTasks[0] ? (
                    <TaskCard task={visibleTasks[0]} />
                ) : null}
                {isExpanded
                    ? visibleTasks.map((task) => <TaskCard key={task.id} task={task} />)
                    : null}
                {isExpanded && sortedTasks.length > 5 ? (
                    <button
                        className="flex h-11 items-center rounded-sm border border-primary/40 px-4 text-sm font-semibold text-primary-text transition-colors duration-150 hover:bg-secondary"
                        onClick={() => setShowAllModal(true)}
                        type="button"
                    >
                        Ver todas ({sortedTasks.length})
                    </button>
                ) : null}
            </div>
            <Dialog onOpenChange={setShowAllModal} open={showAllModal}>
                <DialogContent className="hud-corners max-h-[80vh] gap-0 overflow-y-auto rounded-sm border-primary/50 bg-card p-0 shadow-glow-md">
                    <DialogHeader className="border-b border-primary/30 bg-secondary/60 px-4 py-3 text-left">
                        <DialogTitle className="text-glow font-display text-sm font-bold uppercase tracking-[0.18em] text-primary-text">
                            <span aria-hidden>[ </span>
                            Misiones de {bucket.label}
                            <span aria-hidden> ]</span>
                        </DialogTitle>
                        <DialogDescription>
                            {sortedTasks.length} misiones en esta hora
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-3 p-4">
                        {sortedTasks.map((task) => (
                            <TaskCard key={task.id} task={task} />
                        ))}
                    </div>
                </DialogContent>
            </Dialog>
        </article>
    );
}

const statusLabels: Partial<Record<TaskFeedItem["status_level"], string>> = {
    completed: "Completada",
    failed: "Fallida",
    skipped: "Omitida",
};

const priorityLabels: Record<TaskFeedItem["priority_level"], string> = {
    urgent: "urgente",
    high: "alta",
    medium: "media",
    low: "baja",
};

function TaskCard({ task }: { task: TaskFeedItem }) {
    const router = useRouter();
    const completeTaskMutation = useMutation(useCompleteTask());
    const incrementCountMutation = useMutation(useIncrementTaskCount());
    const isCompleted = task.status_level === "completed";
    const isProblem = task.status_level === "failed" || task.status_level === "skipped";
    const isCompletable = task.status_level === "pending" || task.status_level === "in_progress";
    const isCounter = isCounterTask(task);
    const targetCount = task.target_count ?? null;
    const currentCount = task.current_count ?? 0;
    const counterReached =
        isCounter && targetCount !== null && currentCount >= targetCount;
    const statusLabel = statusLabels[task.status_level];

    const completeTask = () => {
        completeTaskMutation.mutate(
            { taskId: task.id },
            {
                onError: (mutationError) => {
                    toast.error(mutationError.message || "No se pudo completar la misión.");
                },
                onSuccess: () => toast.success("Misión completada."),
            },
        );
    };

    const incrementCounter = () => {
        if (!isCounter || !targetCount) {
            return;
        }
        const nextCount = Math.min(currentCount + 1, targetCount);
        if (nextCount === currentCount) {
            return;
        }
        incrementCountMutation.mutate(
            { taskId: task.id, nextCount, targetCount },
            {
                onError: (mutationError) => {
                    toast.error(
                        mutationError.message || "No se pudo registrar el avance.",
                    );
                },
                onSuccess: () => {
                    if (nextCount >= targetCount) {
                        toast.success("Objetivo cumplido.");
                    }
                },
            },
        );
    };

    const counterMutationPending = incrementCountMutation.isPending;
    const incrementDisabled =
        !isCompletable || counterReached || counterMutationPending;

    return (
        <article
            className={cn(
                "relative overflow-hidden rounded-sm border bg-card p-4 pl-5",
                isProblem
                    ? "border-destructive/50"
                    : task.is_required && !isCompleted
                      ? "border-primary/60 shadow-glow-sm"
                      : "border-primary/25",
            )}
        >
            <div aria-hidden className={cn("absolute left-0 top-0 h-full w-1", priorityBar(task.priority_level))} />
            <div className="flex items-center justify-between gap-3">
                <button
                    className="min-w-0 flex-1 rounded-sm text-left"
                    onClick={() => void router.navigate({ to: "/tasks/$id", params: { id: task.id } })}
                    type="button"
                >
                    <div className="flex flex-wrap items-center gap-2">
                        <h3
                            className={cn(
                                "line-clamp-2 text-base font-semibold text-foreground",
                                isCompleted && "text-muted-foreground line-through",
                            )}
                        >
                            {task.title}
                        </h3>
                        <span className="sr-only">Prioridad {priorityLabels[task.priority_level]}.</span>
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
                                <Repeat aria-hidden className="size-3" />
                                [{currentCount}/{targetCount}]
                            </span>
                        ) : null}
                    </div>
                    <p className="mt-1 flex flex-wrap items-center gap-x-3 text-sm tabular-nums text-muted-foreground">
                        <span>{task.schedule_start_time ?? "Sin horario"}</span>
                        {statusLabel ? (
                            <span
                                className={cn(
                                    "inline-flex items-center gap-1 text-xs font-bold uppercase tracking-[0.14em]",
                                    isCompleted ? "text-success" : "text-destructive",
                                )}
                            >
                                {isCompleted ? (
                                    <CheckCheck aria-hidden className="size-3.5" />
                                ) : (
                                    <TriangleAlert aria-hidden className="size-3.5" />
                                )}
                                {statusLabel}
                            </span>
                        ) : null}
                    </p>
                </button>
                <div className="flex shrink-0 items-center gap-2">
                    {isCounter ? (
                        <button
                            aria-label={counterReached ? "Objetivo cumplido" : "Sumar una unidad al objetivo"}
                            className={cn(
                                "flex h-11 min-w-12 items-center justify-center gap-1 rounded-sm border px-3 text-sm font-bold transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-60",
                                counterReached
                                    ? "border-success/60 text-success"
                                    : "border-primary/40 text-primary-text hover:bg-secondary",
                            )}
                            disabled={incrementDisabled}
                            onClick={incrementCounter}
                            type="button"
                        >
                            {counterMutationPending ? (
                                <Loader2 aria-hidden className="size-4 animate-spin" />
                            ) : counterReached ? (
                                <CircleCheck aria-hidden className="size-4" />
                            ) : (
                                <Plus aria-hidden className="size-4" />
                            )}
                            <span aria-hidden="true">1</span>
                        </button>
                    ) : null}
                    <button
                        aria-label={isCompleted ? "Misión completada" : "Completar misión"}
                        className={cn(
                            "flex size-11 shrink-0 items-center justify-center rounded-sm border transition-colors duration-150 disabled:cursor-not-allowed",
                            isCompleted
                                ? "border-success bg-success text-success-foreground"
                                : "border-primary/50 text-primary-text hover:bg-secondary disabled:opacity-60",
                        )}
                        disabled={!isCompletable || completeTaskMutation.isPending}
                        onClick={completeTask}
                        type="button"
                    >
                        {completeTaskMutation.isPending ? (
                            <Loader2 aria-hidden className="size-5 animate-spin" />
                        ) : (
                            <Check aria-hidden className={cn("size-5", !isCompleted && "opacity-40")} />
                        )}
                    </button>
                </div>
            </div>
            {isCounter ? (
                <div className="mt-3">
                    <CounterTaskProgress
                        category={null}
                        compact
                        currentCount={currentCount}
                        description={task.description ?? null}
                        status={task.status_level}
                        targetCount={targetCount}
                        title={task.title}
                    />
                </div>
            ) : null}
        </article>
    );
}

function CompletedHourCard() {
    return (
        <div className="flex min-h-20 items-center gap-3 rounded-sm border border-success/40 bg-success/5 p-4 text-success">
            <CircleCheck aria-hidden className="size-5" />
            <span className="text-xs font-bold uppercase tracking-[0.18em]">
                Hora completada
            </span>
        </div>
    );
}

function TasksLoadingState() {
    return (
        <div aria-label="Cargando datos del Sistema" className="space-y-4" role="status">
            {Array.from({ length: 3 }, (_, index) => (
                <div className="grid gap-2 sm:grid-cols-[5rem_1fr] sm:gap-4" key={index}>
                    <div className="h-11 animate-pulse rounded-sm bg-muted sm:h-20" />
                    <div className="h-20 animate-pulse rounded-sm bg-muted" />
                </div>
            ))}
        </div>
    );
}

function TasksEmptyState() {
    return (
        <div aria-live="polite" className="py-6 text-center">
            <p className="text-lg font-semibold text-foreground">
                No hay misiones para hoy, Jugador.
            </p>
            <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">
                Crea una misión (por ejemplo, “Tomar agua: 8 vasos”) y el Sistema la asignará
                cuando aplique su horario.
            </p>
            <Link
                className="mt-5 inline-flex h-11 items-center gap-2 rounded-sm bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-glow-sm transition-transform duration-150 active:scale-[0.98]"
                to="/tasks/new"
            >
                <Plus aria-hidden className="size-4" />
                Nueva misión
            </Link>
        </div>
    );
}

function buildBuckets(tasks: TaskFeedItem[]): HourBucketData[] {
    const scheduled = new Map<number, TaskFeedItem[]>();
    const unscheduled: TaskFeedItem[] = [];

    for (const task of tasks) {
        if (!task.schedule_start_time) {
            unscheduled.push(task);
            continue;
        }
        const hour = Number(task.schedule_start_time.split(":")[0]);
        scheduled.set(hour, [...(scheduled.get(hour) ?? []), task]);
    }

    const buckets: HourBucketData[] = [...scheduled.entries()]
        .sort(([firstHour], [secondHour]) => firstHour - secondHour)
        .map(([hour, hourTasks]) => ({
            hour,
            label: formatHour(hour),
            tasks: hourTasks,
        }));

    if (unscheduled.length > 0) {
        buckets.push({ hour: null, label: "Sin horario", tasks: unscheduled });
    }

    return buckets;
}

function nextPendingTask(tasks: TaskFeedItem[]) {
    return tasks.find((task) => task.status_level !== "completed") ?? tasks[0];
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

function formatHour(hour: number) {
    const date = new Date();
    date.setHours(hour, 0, 0, 0);
    return date.toLocaleTimeString("es-MX", { hour: "numeric", hour12: true });
}

function formatToday() {
    return new Date().toLocaleDateString("es-MX", {
        day: "numeric",
        month: "long",
        weekday: "long",
    });
}
