import { useId, useMemo, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ChevronDown, ChevronUp, Plus } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { SystemWindow } from "@/components/system/SystemWindow";
import { DayProgress } from "@/components/tasks/DayProgress";
import { PingDialog } from "@/components/tasks/PingDialog";
import { TaskCard } from "@/components/tasks/TaskCard";
import { TaskTimeline } from "@/components/tasks/TaskTimeline";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { currentMinutes, formatDayWithoutYear, todayDateString } from "@/lib/date";
import { groupTodayTasks, isSettled } from "@/lib/tasks";
import { sortTasksForFeed } from "@/lib/taskSort";
import { cn } from "@/lib/utils";
import { useOwnerAccess } from "@/queries/owner";
import { getTodayTasksOpts } from "@/queries/tasks";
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
    const access = useOwnerAccess();
    const { data, error, isError, isLoading, refetch } = useQuery(getTodayTasksOpts(access.ownerId));
    const [pingTask, setPingTask] = useState<TaskFeedItem | null>(null);
    const tasks = data?.feedItems ?? [];
    const view: TasksView = vista ?? "lista";
    const today = formatDayWithoutYear(todayDateString());

    const changeView = (next: string) => {
        void navigate({ search: next === "linea" ? { vista: "linea" } : {} });
    };

    return (
        <AppShell ownerSwitcher title="Misiones">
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
                        subtitle={`Misiones de ${access.name ?? "hoy"} · ${today}`}
                        title="Misión diaria"
                    >
                        {isLoading ? <TasksLoadingState /> : null}
                        {!isLoading && tasks.length === 0 ? (
                            <TasksEmptyState allyName={access.name} />
                        ) : null}
                        {!isLoading && tasks.length > 0 ? (
                            <>
                                <DayProgress key={access.ownerId} tasks={tasks} />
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
                                    <TabsContent className="mt-4" value="lista">
                                        <TodayList
                                            renderTask={(task) => (
                                                <TaskCard
                                                    canEdit={access.canEdit}
                                                    key={task.id}
                                                    onPing={
                                                        access.canPing && !isSettled(task.status_level)
                                                            ? setPingTask
                                                            : undefined
                                                    }
                                                    task={task}
                                                />
                                            )}
                                            tasks={tasks}
                                        />
                                    </TabsContent>
                                    <TabsContent className="mt-4" value="linea">
                                        <TaskTimeline tasks={tasks} />
                                    </TabsContent>
                                </Tabs>
                            </>
                        ) : null}
                    </SystemWindow>
                )}
            </main>
            <PingDialog
                onClose={() => setPingTask(null)}
                ownerName={access.name ?? ""}
                task={pingTask}
            />
        </AppShell>
    );
}

type RenderTask = (task: TaskFeedItem) => ReactNode;

function TodayList({ renderTask, tasks }: { renderTask: RenderTask; tasks: TaskFeedItem[] }) {
    const { required, open, settled } = useMemo(() => groupTodayTasks(tasks), [tasks]);
    const buckets = useMemo(() => buildBuckets(open), [open]);
    const requiredTitleId = useId();

    return (
        <div className="space-y-4">
            {required.length > 0 ? (
                <section aria-labelledby={requiredTitleId} className="space-y-3">
                    <h3
                        className="flex items-center justify-between text-xs font-bold uppercase tracking-[0.18em] text-primary-text"
                        id={requiredTitleId}
                    >
                        Obligatorias
                        <span className="tabular-nums">[{required.length}]</span>
                    </h3>
                    {required.map(renderTask)}
                </section>
            ) : null}
            {buckets.map((bucket) => (
                <HourBucket bucket={bucket} key={bucket.hour ?? "unscheduled"} renderTask={renderTask} />
            ))}
            {required.length === 0 && open.length === 0 ? (
                <p className="py-4 text-center text-sm text-muted-foreground">
                    No quedan misiones por resolver hoy.
                </p>
            ) : null}
            {settled.length > 0 ? (
                <Collapsible className="border-t border-primary/20 pt-2">
                    <CollapsibleTrigger className="group flex h-11 w-full items-center justify-between rounded-sm px-2 text-xs font-bold uppercase tracking-[0.18em] text-muted-foreground transition-colors duration-150 hover:bg-secondary">
                        Finalizadas [{settled.length}]
                        <ChevronDown
                            aria-hidden
                            className="size-4 transition-transform duration-150 group-data-[state=open]:rotate-180"
                        />
                    </CollapsibleTrigger>
                    <CollapsibleContent className="space-y-3 pt-2">
                        {settled.map(renderTask)}
                    </CollapsibleContent>
                </Collapsible>
            ) : null}
        </div>
    );
}

function HourBucket({
    bucket,
    renderTask,
}: {
    bucket: HourBucketData;
    renderTask: RenderTask;
}) {
    const [isExpanded, setIsExpanded] = useState(false);
    const [showAllModal, setShowAllModal] = useState(false);
    const sortedTasks = useMemo(() => sortTasksForFeed(bucket.tasks), [bucket.tasks]);
    const visibleTasks = sortedTasks.slice(0, isExpanded ? 5 : 1);
    const isCurrentHour = bucket.hour === Math.floor(currentMinutes() / 60);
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
                {visibleTasks.map(renderTask)}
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
                        {sortedTasks.map(renderTask)}
                    </div>
                </DialogContent>
            </Dialog>
        </article>
    );
}

function TasksLoadingState() {
    return (
        <div aria-label="Cargando datos del Sistema" className="space-y-4" role="status">
            <div className="h-8 w-40 animate-pulse rounded-sm bg-muted" />
            <div className="h-2 animate-pulse rounded-sm bg-muted" />
            {Array.from({ length: 3 }, (_, index) => (
                <div className="grid gap-2 sm:grid-cols-[5rem_1fr] sm:gap-4" key={index}>
                    <div className="h-11 animate-pulse rounded-sm bg-muted sm:h-20" />
                    <div className="h-20 animate-pulse rounded-sm bg-muted" />
                </div>
            ))}
        </div>
    );
}

function TasksEmptyState({ allyName }: { allyName: string | null }) {
    if (allyName) {
        return (
            <p aria-live="polite" className="py-6 text-center text-lg font-semibold text-foreground">
                {allyName} no tiene misiones para hoy.
            </p>
        );
    }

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

function formatHour(hour: number) {
    const date = new Date();
    date.setHours(hour, 0, 0, 0);
    return date.toLocaleTimeString("es-MX", { hour: "numeric", hour12: true });
}
