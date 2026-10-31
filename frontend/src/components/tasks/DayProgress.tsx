import { useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { Info } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { getTodayProgressOpts } from "@/queries/tasks";

export function DayProgress() {
    const { data, isError, isLoading } = useQuery(getTodayProgressOpts);
    const isCompleteDay = !!data && data.total > 0 && data.completed === data.total;
    useDailyQuestClearedNotice(data ? isCompleteDay : null);

    if (isLoading) {
        return (
            <div className="mb-5 space-y-3" role="status" aria-label="Cargando progreso">
                <div className="h-8 w-40 animate-pulse rounded-sm bg-muted" />
                <div className="h-2 animate-pulse rounded-sm bg-muted" />
            </div>
        );
    }

    if (isError || !data) {
        return (
            <div className="mb-5 flex items-center gap-3 text-muted-foreground" role="status">
                <Info aria-hidden className="size-4" />
                <p className="text-sm">No se pudo cargar el progreso de la misión diaria.</p>
            </div>
        );
    }

    if (data.total === 0) {
        return null;
    }

    const percentage = clampPercentage(data.percentage);

    return (
        <section aria-label="Progreso de la misión diaria" className="mb-5">
            <div className="flex items-end justify-between gap-4">
                <div>
                    <p className="text-xs font-bold uppercase tracking-[0.18em] text-muted-foreground">
                        Progreso
                    </p>
                    <p className="mt-1 text-2xl font-bold tabular-nums text-foreground">
                        {data.completed}
                        <span className="text-muted-foreground">/{data.total}</span>
                        <span className="ml-2 text-sm font-semibold text-muted-foreground">
                            completadas
                        </span>
                    </p>
                </div>
                <span
                    className={cn(
                        "text-3xl font-bold tabular-nums",
                        isCompleteDay ? "text-success" : "text-primary-text",
                    )}
                >
                    {formatPercentage(percentage)}%
                </span>
            </div>
            <div
                aria-label="Progreso de la misión diaria"
                aria-valuemax={100}
                aria-valuemin={0}
                aria-valuenow={percentage}
                className="mt-3 h-2 overflow-hidden rounded-sm bg-muted"
                role="progressbar"
            >
                <div
                    className={cn(
                        "h-full origin-left transition-transform duration-300 ease-out",
                        isCompleteDay
                            ? "bg-success [--glow:var(--success)] shadow-glow-sm"
                            : "bg-gradient-to-r from-primary to-glow shadow-glow-sm",
                    )}
                    style={{ transform: `scaleX(${percentage / 100})` }}
                />
            </div>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                {data.pending > 0 ? <span>{data.pending} pendientes</span> : null}
                {data.in_progress > 0 ? <span>{data.in_progress} en curso</span> : null}
                {data.skipped > 0 ? <span className="text-destructive">{data.skipped} omitidas</span> : null}
                {data.failed > 0 ? <span className="text-destructive">{data.failed} fallidas</span> : null}
                {isCompleteDay ? (
                    <span className="font-semibold text-success">Misión diaria completada.</span>
                ) : null}
            </div>
        </section>
    );
}

function useDailyQuestClearedNotice(isCompleteDay: boolean | null) {
    const previous = useRef<boolean | null>(null);

    useEffect(() => {
        if (isCompleteDay === null) {
            return;
        }
        if (previous.current === false && isCompleteDay) {
            toast.success("Misión diaria completada. Buen trabajo, Jugador.");
        }
        previous.current = isCompleteDay;
    }, [isCompleteDay]);
}

function clampPercentage(value: number) {
    if (!Number.isFinite(value)) {
        return 0;
    }
    if (value < 0) {
        return 0;
    }
    if (value > 100) {
        return 100;
    }
    return value;
}

function formatPercentage(value: number) {
    return Number.isInteger(value) ? value.toString() : value.toFixed(1);
}
