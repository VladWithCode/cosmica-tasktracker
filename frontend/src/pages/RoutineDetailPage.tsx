import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { CircleX, Pause, Play, SquarePen } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { RoutineHistory } from "@/components/routines/RoutineHistory";
import { RoutineStatusLabel } from "@/components/routines/RoutineStatusLabel";
import { Chip } from "@/components/system/Chip";
import { ConfirmDialog } from "@/components/system/ConfirmDialog";
import { Facts } from "@/components/system/Facts";
import { ReadOnlyNote } from "@/components/system/ReadOnlyNote";
import { SystemError } from "@/components/system/SystemError";
import { SystemWindow } from "@/components/system/SystemWindow";
import { TaskForm } from "@/components/tasks/TaskForm";
import { Button } from "@/components/ui/button";
import { formatDayLong } from "@/lib/date";
import { goalSummary, repeatSummary, scheduleToFormValues, timeSummary } from "@/lib/schedules";
import { toScheduleInput } from "@/lib/schemas/taskForm";
import { useAccessForUser } from "@/queries/owner";
import {
    getScheduleOpts,
    useCancelSchedule,
    useSetSchedulePaused,
    useUpdateSchedule,
} from "@/queries/schedules";
import type { Schedule } from "@/types/schedule";

export function RoutineDetailPage({ scheduleId }: { scheduleId: string }) {
    const { data: schedule, error, isError, refetch } = useQuery(getScheduleOpts(scheduleId));

    return (
        <AppShell showBackButton title="Habilidad">
            <main className="mx-auto min-h-full max-w-3xl space-y-6 px-4 pb-36 pt-6 sm:px-6">
                {schedule ? (
                    <RoutineDetail key={schedule.id} schedule={schedule} />
                ) : isError ? (
                    <SystemError message={error.message} onRetry={() => void refetch()} />
                ) : (
                    <div aria-label="Cargando datos del Sistema" className="space-y-6" role="status">
                        <div className="h-64 animate-pulse rounded-sm border border-primary/25 bg-card" />
                        <div className="h-40 animate-pulse rounded-sm border border-primary/25 bg-card" />
                    </div>
                )}
            </main>
        </AppShell>
    );
}

function RoutineDetail({ schedule }: { schedule: Schedule }) {
    const access = useAccessForUser(schedule.userId);
    const setPaused = useSetSchedulePaused(schedule.id);
    const update = useUpdateSchedule(schedule.id);
    const [isEditing, setIsEditing] = useState(false);
    const isPaused = schedule.status === "paused";
    const isCancelled = schedule.status === "cancelled";
    const canEdit = access?.canEdit === true && !isCancelled;
    const goal = goalSummary(schedule);

    const facts: Array<[string, string]> = [
        ["Se repite", repeatSummary(schedule)],
        ["Horario", timeSummary(schedule)],
    ];
    if (goal) facts.push(["Objetivo", goal]);
    if (schedule.category) facts.push(["Categoría", schedule.category]);
    if (schedule.startDate) facts.push(["Desde", formatDayLong(schedule.startDate.slice(0, 10))]);
    if (schedule.endDate) facts.push(["Hasta", formatDayLong(schedule.endDate.slice(0, 10))]);
    if (schedule.frequencyConfig?.waterReminder === true) facts.push(["Recordatorios", "Activados"]);

    return (
        <>
            <SystemWindow
                glow="md"
                subtitle={access?.name ? `Rutina de ${access.name}` : "Tu rutina"}
                title="Información de la habilidad"
            >
                <div className="space-y-4">
                    <div>
                        <h3 className="break-words text-2xl font-bold text-foreground">{schedule.title}</h3>
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                            <RoutineStatusLabel status={schedule.status} />
                            {schedule.isRequired ? <Chip>Obligatoria</Chip> : null}
                            {schedule.priority === "urgent" || schedule.priority === "high" ? (
                                <Chip tone="alert">Urgente</Chip>
                            ) : null}
                        </div>
                        {schedule.description ? (
                            <p className="mt-3 whitespace-pre-line break-words text-muted-foreground">
                                {schedule.description}
                            </p>
                        ) : null}
                    </div>
                    <Facts facts={facts} />
                    {isPaused ? (
                        <p className="text-sm text-muted-foreground">
                            En pausa no se crean misiones nuevas. Las de días anteriores se conservan.
                        </p>
                    ) : null}
                    {isCancelled ? (
                        <p className="text-sm text-muted-foreground">
                            Esta habilidad ya no crea misiones. Su historial se conserva.
                        </p>
                    ) : null}
                    {access && !access.canEdit ? (
                        <ReadOnlyNote>
                            Solo lectura: tu aliado no te dio permiso para cambiar sus habilidades.
                        </ReadOnlyNote>
                    ) : null}
                    {canEdit ? (
                        <Button
                            disabled={setPaused.isPending}
                            onClick={() => setPaused.mutate(!isPaused)}
                            size="touch"
                            type="button"
                            variant="outline"
                        >
                            {isPaused ? <Play aria-hidden /> : <Pause aria-hidden />}
                            {isPaused ? "Reanudar" : "Pausar"}
                        </Button>
                    ) : null}
                </div>
            </SystemWindow>

            <RoutineHistory scheduleId={schedule.id} />

            {canEdit && isEditing ? (
                <SystemWindow
                    glow="none"
                    subtitle="Los días anteriores no cambian"
                    title="Editar habilidad"
                >
                    <TaskForm
                        defaultValues={scheduleToFormValues(schedule)}
                        error={update.error?.message}
                        isRoutineEdit
                        onCancel={() => setIsEditing(false)}
                        onSubmit={(values) =>
                            update.mutate(toScheduleInput(values), {
                                onSuccess: () => setIsEditing(false),
                            })
                        }
                        pending={update.isPending}
                        submitLabel="Guardar cambios"
                    />
                </SystemWindow>
            ) : null}
            {canEdit && !isEditing ? (
                <div className="flex flex-wrap justify-end gap-2">
                    <CancelRoutine schedule={schedule} />
                    <Button onClick={() => setIsEditing(true)} size="touch" type="button" variant="outline">
                        <SquarePen aria-hidden />
                        Editar habilidad
                    </Button>
                </div>
            ) : null}
        </>
    );
}

function CancelRoutine({ schedule }: { schedule: Schedule }) {
    const [isConfirming, setIsConfirming] = useState(false);
    const navigate = useNavigate();
    const cancel = useCancelSchedule(schedule.id);

    return (
        <>
            <Button
                onClick={() => setIsConfirming(true)}
                size="touch"
                type="button"
                variant="outline-destructive"
            >
                <CircleX aria-hidden />
                Cancelar habilidad
            </Button>
            <ConfirmDialog
                confirmLabel="Cancelar habilidad"
                description={`«${schedule.title}» dejará de crear misiones y no se podrá reactivar. Su historial se conserva.`}
                onConfirm={() =>
                    cancel.mutate(undefined, {
                        onSuccess: () => void navigate({ replace: true, to: "/schedules" }),
                    })
                }
                onOpenChange={setIsConfirming}
                open={isConfirming}
                pending={cancel.isPending}
                title="Cancelar habilidad"
                variant="alert"
            />
        </>
    );
}
