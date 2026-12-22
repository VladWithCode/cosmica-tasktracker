import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { GlassWater, Plus } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { RoutineCard } from "@/components/routines/RoutineCard";
import { SystemError } from "@/components/system/SystemError";
import { SystemWindow } from "@/components/system/SystemWindow";
import { Button } from "@/components/ui/button";
import { compareSchedules } from "@/lib/schedules";
import { isOneOff } from "@/lib/tasks";
import { cn } from "@/lib/utils";
import { useOwnerAccess } from "@/queries/owner";
import { getSchedulesOpts } from "@/queries/schedules";
import type { ScheduleStatus } from "@/types/schedule";

type StatusFilter = ScheduleStatus | "all";

const filters: Array<{ value: StatusFilter; label: string }> = [
    { value: "all", label: "Todas" },
    { value: "active", label: "Activas" },
    { value: "paused", label: "En pausa" },
    { value: "cancelled", label: "Canceladas" },
];

export function RoutinesPage() {
    const access = useOwnerAccess();
    const { data, error, isError, isPending, refetch } = useQuery(getSchedulesOpts(access.ownerId));
    const [filter, setFilter] = useState<StatusFilter>("all");

    const routines = useMemo(
        () =>
            (data ?? [])
                .filter((schedule) => !isOneOff(schedule.frequencyConfig))
                .sort(compareSchedules),
        [data],
    );
    const matching = (value: StatusFilter) =>
        value === "all" ? routines : routines.filter(({ status }) => status === value);
    const visible = matching(filter);

    return (
        <AppShell ownerSwitcher title="Habilidades">
            <main className="mx-auto min-h-full max-w-3xl px-4 pb-28 pt-6 sm:px-6">
                {isError ? (
                    <SystemError message={error.message} onRetry={() => void refetch()} />
                ) : (
                    <SystemWindow
                        actions={
                            access.canCreate ? (
                                <Button asChild size="touch">
                                    <Link
                                        aria-label="Nueva habilidad"
                                        search={{ tipo: "habilidad" }}
                                        to="/tasks/new"
                                    >
                                        <Plus aria-hidden />
                                        Nueva
                                    </Link>
                                </Button>
                            ) : null
                        }
                        glow="md"
                        subtitle={access.name ? `Rutinas de ${access.name}` : "Tus rutinas"}
                        title="Habilidades"
                    >
                        {isPending ? (
                            <div aria-label="Cargando datos del Sistema" className="space-y-3" role="status">
                                {[0, 1, 2].map((row) => (
                                    <div className="h-20 animate-pulse rounded-sm bg-muted" key={row} />
                                ))}
                            </div>
                        ) : null}
                        {data && routines.length === 0 ? (
                            <EmptyState allyName={access.name} canCreate={access.canCreate} />
                        ) : null}
                        {routines.length > 0 ? (
                            <div className="space-y-4">
                                <div
                                    aria-label="Filtrar por estado"
                                    className="grid grid-cols-2 gap-2 sm:grid-cols-4"
                                    role="group"
                                >
                                    {filters.map(({ value, label }) => (
                                        <button
                                            aria-pressed={value === filter}
                                            className={cn(
                                                "h-11 rounded-sm border px-2 text-sm font-semibold tabular-nums transition-colors duration-150",
                                                value === filter
                                                    ? "border-primary bg-secondary text-primary-text"
                                                    : "border-primary/25 text-muted-foreground hover:bg-secondary",
                                            )}
                                            key={value}
                                            onClick={() => setFilter(value)}
                                            type="button"
                                        >
                                            {label} [{matching(value).length}]
                                        </button>
                                    ))}
                                </div>
                                {visible.length > 0 ? (
                                    <ul className="space-y-3">
                                        {visible.map((schedule) => (
                                            <li key={schedule.id}>
                                                <RoutineCard canEdit={access.canEdit} schedule={schedule} />
                                            </li>
                                        ))}
                                    </ul>
                                ) : (
                                    <p aria-live="polite" className="py-4 text-center text-sm text-muted-foreground">
                                        No hay habilidades con este estado.
                                    </p>
                                )}
                            </div>
                        ) : null}
                    </SystemWindow>
                )}
            </main>
        </AppShell>
    );
}

function EmptyState({ allyName, canCreate }: { allyName: string | null; canCreate: boolean }) {
    return (
        <div aria-live="polite" className="py-6 text-center">
            <p className="text-lg font-semibold text-foreground">
                {allyName ? `${allyName} no tiene habilidades.` : "Aún no tienes habilidades, Jugador."}
            </p>
            {canCreate ? (
                <>
                    <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">
                        Una habilidad es una rutina: el Sistema crea su misión cada día que toca.
                    </p>
                    <Button asChild className="mt-5" size="touch" variant="outline">
                        <Link search={{ tipo: "agua" }} to="/tasks/new">
                            <GlassWater aria-hidden />
                            Empezar con “Tomar agua”
                        </Link>
                    </Button>
                </>
            ) : null}
        </div>
    );
}
