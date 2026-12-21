import { addDays, lastDays, todayDateString, weekDays } from "@/lib/date";
import type { TaskMetricsRange } from "@/types/task";

export type StatsRange = "7-dias" | "30-dias" | "3-meses";

export const statsRangeOptions: Array<{ value: StatsRange; label: string }> = [
    { value: "7-dias", label: "7 días" },
    { value: "30-dias", label: "30 días" },
    { value: "3-meses", label: "3 meses" },
];

/** Three months start on a Monday, so the heatmap has whole weeks. */
export function daysOfRange(range: StatsRange, today = todayDateString()): { from: string; to: string } {
    if (range === "3-meses") {
        return { from: addDays(weekDays(today)[0]!, -12 * 7), to: today };
    }
    return lastDays(range === "7-dias" ? 7 : 30, today);
}

export function streakLabel(days: number): string {
    return `${days} ${days === 1 ? "día" : "días"}`;
}

/** Few dismissals say nothing, so the advice needs a minimum count and a minimum share. */
export function hasManyDismissals(metrics: Pick<TaskMetricsRange, "dismissed" | "dismissal_rate">) {
    return metrics.dismissed >= 3 && metrics.dismissal_rate >= 20;
}

/** From 0, a day without tasks, to 5, everything completed. */
export function heatStep(percentage: number, total: number): 0 | 1 | 2 | 3 | 4 | 5 {
    if (total === 0) return 0;
    if (percentage <= 0) return 1;
    if (percentage < 34) return 2;
    if (percentage < 67) return 3;
    return percentage < 100 ? 4 : 5;
}
