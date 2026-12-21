import {
    CheckCheck,
    CircleX,
    Clock,
    EyeOff,
    Play,
    SkipForward,
    type LucideIcon,
} from "lucide-react";
import { taskStatusLabels } from "@/lib/tasks";
import { cn } from "@/lib/utils";
import type { TaskStatus } from "@/types/task";

export const taskStatusIcons: Record<TaskStatus, LucideIcon> = {
    pending: Clock,
    in_progress: Play,
    completed: CheckCheck,
    skipped: SkipForward,
    failed: CircleX,
    dismissed: EyeOff,
};

const statusColors: Record<TaskStatus, string> = {
    pending: "text-muted-foreground",
    in_progress: "text-primary-text",
    completed: "text-success",
    skipped: "text-destructive",
    failed: "text-destructive",
    dismissed: "text-muted-foreground",
};

export function TaskStatusLabel({ status }: { status: TaskStatus }) {
    const Icon = taskStatusIcons[status];

    return (
        <span
            className={cn(
                "inline-flex items-center gap-1 text-xs font-bold uppercase tracking-[0.14em]",
                statusColors[status],
            )}
        >
            <Icon aria-hidden className="size-3.5" />
            {taskStatusLabels[status]}
        </span>
    );
}
