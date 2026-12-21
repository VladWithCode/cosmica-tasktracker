import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { EyeOff } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { CompletionColumns } from "@/components/stats/CompletionColumns";
import { CompletionHeatmap } from "@/components/stats/CompletionHeatmap";
import { DaysTable } from "@/components/stats/DaysTable";
import { ChoiceGroup } from "@/components/system/Field";
import { Facts } from "@/components/system/Facts";
import { QuestProgress } from "@/components/system/QuestProgress";
import { SystemError } from "@/components/system/SystemError";
import { SystemWindow } from "@/components/system/SystemWindow";
import { TaskStatusLabel } from "@/components/tasks/TaskStatusLabel";
import { Button } from "@/components/ui/button";
import { formatDayShort } from "@/lib/date";
import { daysOfRange, hasManyDismissals, statsRangeOptions, type StatsRange } from "@/lib/stats";
import { cn } from "@/lib/utils";
import { useOwnerAccess, type OwnerAccess } from "@/queries/owner";
import { getTaskHistoryOpts, getTaskMetricsOpts } from "@/queries/tasks";
import type { TaskHistoryDay, TaskMetricsRange, TaskStatus } from "@/types/task";

interface StatsPageProps {
    range: StatsRange;
    onRangeChange: (range: StatsRange) => void;
}

export function StatsPage({ range, onRangeChange }: StatsPageProps) {
    const access = useOwnerAccess();

    return (
        <AppShell ownerSwitcher title="Estado">
            <main className="mx-auto min-h-full max-w-3xl space-y-6 px-4 pb-36 pt-6 sm:px-6">
                <ChoiceGroup
                    className="grid-cols-3"
                    label="Periodo"
                    onChange={onRangeChange}
                    options={statsRangeOptions}
                    value={range}
                />
                <Stats access={access} key={access.ownerId} range={range} />
            </main>
        </AppShell>
    );
}

function Stats({ access, range }: { access: OwnerAccess; range: StatsRange }) {
    const days = daysOfRange(range);
    const metrics = useQuery({
        ...getTaskMetricsOpts(days, access.ownerId),
        placeholderData: keepPreviousData,
    });
    const history = useQuery({
        ...getTaskHistoryOpts(days, access.ownerId),
        placeholderData: keepPreviousData,
    });
    const error = metrics.error ?? history.error;

    if (error) {
        const retry = () => void Promise.all([metrics.refetch(), history.refetch()]);
        return <SystemError message={error.message} onRetry={retry} />;
    }
    if (!metrics.data || !history.data) {
        return (
            <div aria-label="Cargando datos del Sistema" className="space-y-6" role="status">
                <div className="h-56 animate-pulse rounded-sm border border-primary/25 bg-card" />
                <div className="h-72 animate-pulse rounded-sm border border-primary/25 bg-card" />
            </div>
        );
    }

    const isUpdating = metrics.isPlaceholderData || history.isPlaceholderData;
    return (
        <div
            aria-busy={isUpdating}
            className={cn("space-y-6 transition-opacity duration-150", isUpdating && "opacity-50")}
        >
            <Summary access={access} metrics={metrics.data} />
            {metrics.data.total > 0 ? (
                <>
                    {hasManyDismissals(metrics.data) ? (
                        <DismissalAdvice access={access} rate={metrics.data.dismissal_rate} />
                    ) : null}
                    <DailyChart history={history.data} />
                    <Breakdown metrics={metrics.data} />
                </>
            ) : null}
        </div>
    );
}

function Summary({ access, metrics }: { access: OwnerAccess; metrics: TaskMetricsRange }) {
    const best = metrics.best_day;

    return (
        <SystemWindow
            glow="md"
            subtitle={`${access.name ? `Rendimiento de ${access.name}` : "Tu rendimiento"} · ${formatDayShort(metrics.from)} – ${formatDayShort(metrics.to)}`}
            title="Estado"
        >
            {metrics.total === 0 ? (
                <p aria-live="polite" className="py-4 text-center text-muted-foreground">
                    No hay misiones en este periodo. Completa misiones y aquí verás el avance.
                </p>
            ) : (
                <div className="space-y-4">
                    <div>
                        <p className="text-4xl font-bold text-foreground">{Math.round(metrics.percentage)}%</p>
                        <QuestProgress
                            className="mt-2"
                            label="Misiones completadas"
                            max={metrics.total}
                            value={metrics.completed}
                        />
                    </div>
                    <Facts
                        facts={[
                            [
                                "Racha actual",
                                `${metrics.current_streak} ${metrics.current_streak === 1 ? "día" : "días"}`,
                            ],
                            ["Días activos", `${metrics.active_days} de ${metrics.days_count}`],
                            [
                                "Mejor día",
                                best ? `${Math.round(best.percentage)}% · ${formatDayShort(best.date)}` : "—",
                            ],
                            ["Avances registrados", String(metrics.completions_count)],
                        ]}
                    />
                </div>
            )}
        </SystemWindow>
    );
}

function DismissalAdvice({ access, rate }: { access: OwnerAccess; rate: number }) {
    return (
        <SystemWindow
            glow="none"
            subtitle={`${access.name ? `${access.name} descartó` : "Descartaste"} el ${Math.round(rate)}% de las misiones`}
            title="Consejo"
        >
            <p className="flex gap-3 text-sm text-foreground">
                <EyeOff aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                {access.name
                    ? "Puede ser buen momento para revisar juntos si sus habilidades encajan en su día."
                    : "Si una habilidad no encaja en tu día, cambia su horario o ponla en pausa. Pocas misiones cumplidas valen más que muchas descartadas."}
            </p>
        </SystemWindow>
    );
}

function DailyChart({ history }: { history: { from: string; to: string; days: TaskHistoryDay[] } }) {
    const [showTable, setShowTable] = useState(false);

    return (
        <SystemWindow glow="none" subtitle="Porcentaje de misiones completadas" title="Día a día">
            {history.days.length > 31 ? (
                <CompletionHeatmap days={history.days} from={history.from} to={history.to} />
            ) : (
                <CompletionColumns days={history.days} />
            )}
            <Button
                aria-expanded={showTable}
                className="mt-4"
                onClick={() => setShowTable((current) => !current)}
                size="touch"
                type="button"
                variant="outline"
            >
                {showTable ? "Ocultar tabla" : "Ver como tabla"}
            </Button>
            {showTable ? <DaysTable days={history.days} /> : null}
        </SystemWindow>
    );
}

function Breakdown({ metrics }: { metrics: TaskMetricsRange }) {
    const counts: Array<[TaskStatus, number]> = [
        ["completed", metrics.completed],
        ["pending", metrics.pending],
        ["in_progress", metrics.in_progress],
        ["skipped", metrics.skipped],
        ["failed", metrics.failed],
        ["dismissed", metrics.dismissed],
    ];

    return (
        <SystemWindow glow="none" subtitle="Cómo terminaron las misiones" title="Resumen">
            <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {counts.map(([status, count]) => (
                    <div className="rounded-sm border border-primary/25 px-3 py-2" key={status}>
                        <dt>
                            <TaskStatusLabel status={status} />
                        </dt>
                        <dd className="text-xl font-bold text-foreground">{count}</dd>
                    </div>
                ))}
            </dl>
        </SystemWindow>
    );
}
