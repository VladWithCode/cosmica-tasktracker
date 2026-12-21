import { Link } from "@tanstack/react-router";
import { Pause, Play } from "lucide-react";
import { RoutineStatusLabel } from "@/components/routines/RoutineStatusLabel";
import { Chip } from "@/components/system/Chip";
import { Button } from "@/components/ui/button";
import { goalSummary, repeatSummary, timeSummary } from "@/lib/schedules";
import { cn } from "@/lib/utils";
import { useSetSchedulePaused } from "@/queries/schedules";
import type { Schedule } from "@/types/schedule";

export function RoutineCard({ schedule, canEdit }: { schedule: Schedule; canEdit: boolean }) {
    const setPaused = useSetSchedulePaused(schedule.id);
    const isPaused = schedule.status === "paused";
    const isCancelled = schedule.status === "cancelled";
    const isUrgent = schedule.priority === "urgent" || schedule.priority === "high";
    const summary = [repeatSummary(schedule), timeSummary(schedule), goalSummary(schedule)];

    return (
        <article className="relative flex items-center gap-3 overflow-hidden rounded-sm border border-primary/25 bg-card p-4 pl-5">
            <div
                aria-hidden
                className={cn(
                    "absolute left-0 top-0 h-full w-1",
                    isCancelled ? "bg-muted-foreground/40" : isUrgent ? "bg-destructive" : "bg-primary",
                )}
            />
            <Link
                className="min-w-0 flex-1 rounded-sm"
                params={{ id: schedule.id }}
                to="/schedules/$id"
            >
                <div className="flex flex-wrap items-center gap-2">
                    <h3
                        className={cn(
                            "line-clamp-2 text-base font-semibold text-foreground",
                            isCancelled && "text-muted-foreground",
                        )}
                    >
                        {schedule.title}
                    </h3>
                    {schedule.isRequired ? <Chip>Obligatoria</Chip> : null}
                </div>
                <p className="mt-1 text-sm tabular-nums text-muted-foreground">
                    {summary.filter(Boolean).join(" · ")}
                </p>
                {schedule.status === "active" ? null : (
                    <p className="mt-1">
                        <RoutineStatusLabel status={schedule.status} />
                    </p>
                )}
            </Link>
            {canEdit && !isCancelled ? (
                <Button
                    aria-label={`${isPaused ? "Reanudar" : "Pausar"} ${schedule.title}`}
                    className="size-11"
                    disabled={setPaused.isPending}
                    onClick={() => setPaused.mutate(!isPaused)}
                    size="icon"
                    type="button"
                    variant="outline"
                >
                    {isPaused ? <Play aria-hidden /> : <Pause aria-hidden />}
                </Button>
            ) : null}
        </article>
    );
}
