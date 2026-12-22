import { minutesOfDay } from "@/lib/date";
import type { TaskFeedItem, TaskStatus } from "@/types/task";

export const taskStatusLabels: Record<TaskStatus, string> = {
    pending: "Pendiente",
    in_progress: "En curso",
    completed: "Completada",
    skipped: "Omitida",
    failed: "Fallida",
    dismissed: "Descartada",
};

/** Created for a single day, so no routine brings it back. */
export function isOneOff(frequencyConfig: Record<string, unknown> | null | undefined): boolean {
    return frequencyConfig?.singleInstance === true;
}

/** A settled task has a final status for its day. */
export function isSettled(status: TaskStatus): boolean {
    return (
        status === "completed" ||
        status === "skipped" ||
        status === "failed" ||
        status === "dismissed"
    );
}

/** Status a counter task takes when its count changes. */
export function statusForCount(
    count: number,
    target: number | null | undefined,
    current: TaskStatus,
): TaskStatus {
    if (!target) return current;
    if (count >= target) return "completed";
    if (current === "completed") return count > 0 ? "in_progress" : "pending";
    return current;
}

export interface TodayGroups {
    required: TaskFeedItem[];
    open: TaskFeedItem[];
    settled: TaskFeedItem[];
}

export function groupTodayTasks(tasks: TaskFeedItem[]): TodayGroups {
    const groups: TodayGroups = { required: [], open: [], settled: [] };
    for (const task of tasks) {
        if (isSettled(task.status_level)) {
            groups.settled.push(task);
        } else if (task.is_required) {
            groups.required.push(task);
        } else {
            groups.open.push(task);
        }
    }
    groups.required = sortTasksByStart(groups.required);
    groups.settled = sortTasksByStart(groups.settled);
    return groups;
}

/** Earliest start first; tasks without a start time go last. */
export function sortTasksByStart(tasks: TaskFeedItem[]): TaskFeedItem[] {
    return [...tasks].sort((first, second) => startMinutes(first) - startMinutes(second));
}

function startMinutes(task: TaskFeedItem) {
    return task.schedule_start_time ? minutesOfDay(task.schedule_start_time) : 24 * 60;
}

export interface DaySummary extends Record<TaskStatus, number> {
    total: number;
    percentage: number;
    required: number;
    requiredCompleted: number;
}

export function summarizeDay(tasks: TaskFeedItem[]): DaySummary {
    const summary: DaySummary = {
        total: tasks.length,
        percentage: 0,
        required: 0,
        requiredCompleted: 0,
        pending: 0,
        in_progress: 0,
        completed: 0,
        skipped: 0,
        failed: 0,
        dismissed: 0,
    };
    for (const task of tasks) {
        summary[task.status_level] += 1;
        if (task.is_required) {
            summary.required += 1;
            summary.requiredCompleted += task.status_level === "completed" ? 1 : 0;
        }
    }
    if (tasks.length > 0) {
        summary.percentage = Math.round((summary.completed * 1000) / tasks.length) / 10;
    }
    return summary;
}
