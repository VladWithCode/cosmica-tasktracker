import { CirclePause, CircleX, Repeat, type LucideIcon } from "lucide-react";
import { scheduleStatusLabels } from "@/lib/schedules";
import { cn } from "@/lib/utils";
import type { ScheduleStatus } from "@/types/schedule";

const statusIcons: Record<ScheduleStatus, LucideIcon> = {
    active: Repeat,
    paused: CirclePause,
    cancelled: CircleX,
};

const statusColors: Record<ScheduleStatus, string> = {
    active: "text-primary-text",
    paused: "text-warning",
    cancelled: "text-muted-foreground",
};

export function RoutineStatusLabel({ status }: { status: ScheduleStatus }) {
    const Icon = statusIcons[status];

    return (
        <span
            className={cn(
                "inline-flex items-center gap-1 text-xs font-bold uppercase tracking-[0.14em]",
                statusColors[status],
            )}
        >
            <Icon aria-hidden className="size-3.5" />
            {scheduleStatusLabels[status]}
        </span>
    );
}
