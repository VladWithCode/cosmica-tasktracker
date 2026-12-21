import { useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { BellRing, Eye, SquarePen, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/layout/AppShell";
import { ConfirmDialog } from "@/components/system/ConfirmDialog";
import { SystemWindow } from "@/components/system/SystemWindow";
import { CounterButtons } from "@/components/tasks/CounterButtons";
import { CounterTaskProgress } from "@/components/tasks/CounterTaskProgress";
import { PingDialog } from "@/components/tasks/PingDialog";
import { TaskEditForm } from "@/components/tasks/TaskEditForm";
import { TaskNotes } from "@/components/tasks/TaskNotes";
import { taskStatusIcons, TaskStatusLabel } from "@/components/tasks/TaskStatusLabel";
import { Button } from "@/components/ui/button";
import { useTaskActions } from "@/hooks/useTaskActions";
import { formatClock, formatDayWithoutYear, toClock, toDateString } from "@/lib/date";
import { isOneOff, isSettled, taskStatusLabels } from "@/lib/tasks";
import { cn } from "@/lib/utils";
import { useAccessForUser } from "@/queries/owner";
import { getTaskByIdOpts, useDeleteTask } from "@/queries/tasks";
import type { Task, TaskStatus } from "@/types/task";

const statusOrder: TaskStatus[] = [
    "pending",
    "in_progress",
    "completed",
    "skipped",
    "failed",
    "dismissed",
];

export function TaskDetailPage({ taskId }: { taskId: string }) {
    const { data, error, isError, refetch } = useQuery(getTaskByIdOpts(taskId));

    return (
        <AppShell showBackButton title="Misión">
            <main className="mx-auto min-h-full max-w-3xl space-y-6 px-4 pb-36 pt-6 sm:px-6">
                {data ? <TaskDetail key={data.task.id} task={data.task} /> : null}
                {!data && isError ? (
                    <SystemWindow badge title="Error" variant="alert">
                        <p className="text-foreground">El Sistema no respondió.</p>
                        <p className="mt-1 text-sm text-muted-foreground">{error.message}</p>
                        <Button
                            className="mt-4"
                            onClick={() => void refetch()}
                            size="touch"
                            type="button"
                            variant="outline-destructive"
                        >
                            Reintentar
                        </Button>
                    </SystemWindow>
                ) : null}
                {!data && !isError ? (
                    <div aria-label="Cargando datos del Sistema" className="space-y-6" role="status">
                        <div className="h-80 animate-pulse rounded-sm border border-primary/25 bg-card" />
                        <div className="h-40 animate-pulse rounded-sm border border-primary/25 bg-card" />
                    </div>
                ) : null}
            </main>
        </AppShell>
    );
}

function TaskDetail({ task }: { task: Task }) {
    const access = useAccessForUser(task.userId);
    const { dismiss, setCount, setStatus } = useTaskActions({
        id: task.id,
        status_level: task.status,
        current_count: task.currentCount,
        target_count: task.targetCount,
    });
    const [isEditing, setIsEditing] = useState(false);
    const [isPinging, setIsPinging] = useState(false);
    const canEdit = task.canEdit === true;
    const isSingleDay = isOneOff(task.frequencyConfig);
    const isOwn = access !== null && access.ownerId === null;
    const owner = access?.name ? `Misión de ${access.name}` : "Tu misión";

    const selectStatus = (status: TaskStatus) => {
        if (status === "dismissed") {
            dismiss();
        } else {
            setStatus(status);
        }
    };

    return (
        <>
            <SystemWindow
                glow="md"
                subtitle={`${owner} · ${formatDayWithoutYear(toDateString(task.date))}`}
                title="Información de la misión"
            >
                <div className="space-y-4">
                    <div>
                        <h3 className="break-words text-2xl font-bold text-foreground">{task.title}</h3>
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                            <TaskStatusLabel status={task.status} />
                            {task.isRequired ? (
                                <Chip className="border-primary/40 text-primary-text">Obligatoria</Chip>
                            ) : null}
                            {task.priority === "urgent" || task.priority === "high" ? (
                                <Chip className="border-destructive/50 text-destructive">Urgente</Chip>
                            ) : null}
                        </div>
                        {task.description ? (
                            <p className="mt-3 whitespace-pre-line break-words text-muted-foreground">
                                {task.description}
                            </p>
                        ) : null}
                    </div>

                    <TaskFacts task={task} />

                    {task.targetCount ? (
                        <CounterTaskProgress
                            actions={
                                canEdit ? (
                                    <CounterButtons
                                        currentCount={task.currentCount}
                                        onChange={setCount}
                                        targetCount={task.targetCount}
                                        title={task.title}
                                    />
                                ) : null
                            }
                            category={task.category}
                            compact
                            currentCount={task.currentCount}
                            description={task.description}
                            frequencyConfig={task.frequencyConfig}
                            status={task.status}
                            targetCount={task.targetCount}
                            title={task.title}
                        />
                    ) : null}

                    {canEdit ? (
                        <StatusButtons
                            isRoutine={!isSingleDay}
                            onSelect={selectStatus}
                            status={task.status}
                        />
                    ) : (
                        <p className="flex items-center gap-2 rounded-sm border border-primary/25 bg-secondary/60 px-3 py-2 text-sm text-muted-foreground">
                            <Eye aria-hidden className="size-4 shrink-0" />
                            Solo lectura: tu aliado no te dio permiso para cambiar sus misiones.
                        </p>
                    )}

                    {access?.canPing && !isSettled(task.status) ? (
                        <Button
                            onClick={() => setIsPinging(true)}
                            size="touch"
                            type="button"
                            variant="outline"
                        >
                            <BellRing aria-hidden />
                            Enviar recordatorio
                        </Button>
                    ) : null}
                </div>
            </SystemWindow>

            <SystemWindow glow="none" subtitle="No cambian la habilidad ni otros días" title="Notas">
                <TaskNotes canEdit={canEdit} notes={task.notes ?? ""} taskId={task.id} />
            </SystemWindow>

            {canEdit && isEditing ? (
                <SystemWindow
                    glow="none"
                    subtitle="Horario, objetivo y prioridad"
                    title="Editar misión"
                >
                    <TaskEditForm onClose={() => setIsEditing(false)} task={task} />
                </SystemWindow>
            ) : null}

            {canEdit && !isEditing ? (
                <div className="flex flex-wrap justify-end gap-2">
                    {isSingleDay && isOwn ? <AbandonTask task={task} /> : null}
                    <Button
                        onClick={() => setIsEditing(true)}
                        size="touch"
                        type="button"
                        variant="outline"
                    >
                        <SquarePen aria-hidden />
                        Editar misión
                    </Button>
                </div>
            ) : null}

            <PingDialog
                onClose={() => setIsPinging(false)}
                ownerName={access?.name ?? ""}
                task={isPinging ? task : null}
            />
        </>
    );
}

function StatusButtons({
    status,
    isRoutine,
    onSelect,
}: {
    status: TaskStatus;
    isRoutine: boolean;
    onSelect: (status: TaskStatus) => void;
}) {
    return (
        <div className="space-y-1.5">
            <div aria-label="Estado de la misión" className="grid grid-cols-2 gap-2 sm:grid-cols-3" role="group">
                {statusOrder.map((option) => {
                    const Icon = taskStatusIcons[option];
                    const isSelected = option === status;
                    return (
                        <button
                            aria-pressed={isSelected}
                            className={cn(
                                "flex min-h-11 items-center gap-2 rounded-sm border px-3 text-sm font-semibold transition-colors duration-150",
                                isSelected
                                    ? "border-primary bg-secondary text-primary-text"
                                    : "border-primary/25 text-muted-foreground hover:bg-secondary",
                            )}
                            key={option}
                            onClick={() => (isSelected ? undefined : onSelect(option))}
                            type="button"
                        >
                            <Icon aria-hidden className="size-4 shrink-0" />
                            {taskStatusLabels[option]}
                        </button>
                    );
                })}
            </div>
            {isRoutine ? (
                <p className="text-xs text-muted-foreground">
                    «Descartada» quita la misión de este día. La habilidad sigue activa.
                </p>
            ) : null}
        </div>
    );
}

function AbandonTask({ task }: { task: Task }) {
    const [isConfirming, setIsConfirming] = useState(false);
    const navigate = useNavigate();
    const deleteTask = useDeleteTask(task.id);

    const abandon = () => {
        deleteTask.mutate(undefined, {
            onSuccess: () => {
                toast.success("Misión abandonada.");
                void navigate({ replace: true, to: "/tasks" });
            },
        });
    };

    return (
        <>
            <Button
                onClick={() => setIsConfirming(true)}
                size="touch"
                type="button"
                variant="outline-destructive"
            >
                <Trash2 aria-hidden />
                Abandonar misión
            </Button>
            <ConfirmDialog
                confirmLabel="Abandonar"
                description={`«${task.title}» se borrará. Esta acción no se puede deshacer.`}
                onConfirm={abandon}
                onOpenChange={setIsConfirming}
                open={isConfirming}
                pending={deleteTask.isPending}
                title="Abandonar misión"
                variant="alert"
            />
        </>
    );
}

function TaskFacts({ task }: { task: Task }) {
    const facts: Array<[label: string, value: string]> = [["Horario", formatTimeRange(task)]];
    if (task.duration) {
        facts.push(["Duración", `${task.duration} min`]);
    }
    if (task.category) {
        facts.push(["Categoría", task.category]);
    }
    if (task.actualStart) {
        facts.push(["Inicio real", formatClock(task.actualStart)]);
    }
    if (task.completedAt) {
        facts.push(["Completada", formatClock(task.completedAt)]);
    }

    return (
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {facts.map(([label, value]) => (
                <div className="rounded-sm border border-primary/25 px-3 py-2" key={label}>
                    <dt className="text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground">
                        {label}
                    </dt>
                    <dd className="mt-0.5 break-words font-semibold tabular-nums text-foreground">
                        {value}
                    </dd>
                </div>
            ))}
        </dl>
    );
}

function Chip({ children, className }: { children: ReactNode; className: string }) {
    return (
        <span
            className={cn(
                "rounded-sm border px-1.5 py-0.5 text-[0.6875rem] font-bold uppercase tracking-[0.14em]",
                className,
            )}
        >
            {children}
        </span>
    );
}

function formatTimeRange(task: Task) {
    if (!task.startTime) {
        return "Cualquier hora";
    }
    const start = toClock(task.startTime);
    return task.endTime ? `${start} – ${toClock(task.endTime)}` : start;
}
