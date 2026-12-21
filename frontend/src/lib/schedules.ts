import { addDays, minutesOfDay, parseDateString, todayDateString } from "@/lib/date";
import {
    customUnitLabels,
    defaultTaskFormValues,
    repeatsOnWeekdays,
    weekdayOptions,
    type CustomUnit,
    type TaskFormValues,
} from "@/lib/schemas/taskForm";
import type { Schedule, ScheduleStatus } from "@/types/schedule";

export const scheduleStatusLabels: Record<ScheduleStatus, string> = {
    active: "Activa",
    paused: "En pausa",
    cancelled: "Cancelada",
};

export function isWaterSchedule({ frequencyConfig }: Schedule): boolean {
    return Boolean(
        frequencyConfig && ("waterUnit" in frequencyConfig || "waterReminder" in frequencyConfig),
    );
}

/** The routine as the form edits it. The server replaces every field on save. */
export function scheduleToFormValues(schedule: Schedule): TaskFormValues {
    const date = schedule.startDate?.slice(0, 10) ?? todayDateString();
    const defaults = defaultTaskFormValues(date, null);
    const startTime = clockOf(schedule.startTime);
    const minutes = schedule.durationMinutes ?? 0;
    const isWater = isWaterSchedule(schedule);

    return {
        ...defaults,
        ...repeatValues(schedule),
        kind: "routine",
        title: schedule.title ?? "",
        description: schedule.description ?? "",
        endDate: schedule.endDate?.slice(0, 10) ?? "",
        timeMode: startTime ? "time" : minutes > 0 ? "duration" : "anytime",
        startTime,
        endTime: clockOf(schedule.endTime) || endOf(startTime, minutes),
        durationMinutes: !startTime && minutes > 0 ? String(minutes) : "",
        weekdays: schedule.repeatWeekdays?.length ? schedule.repeatWeekdays : defaults.weekdays,
        goal: !schedule.targetCount ? "none" : isWater ? "water" : "count",
        targetCount: schedule.targetCount ? String(schedule.targetCount) : "",
        waterUnit: isWater && schedule.frequencyConfig?.waterUnit !== "vasos" ? "litros" : "vasos",
        waterReminder: schedule.frequencyConfig?.waterReminder === true,
        priority: schedule.priority === "urgent" || schedule.priority === "high" ? "urgent" : "medium",
        isRequired: schedule.isRequired ?? false,
        category: schedule.category ?? "",
    };
}

type RepeatValues = Pick<TaskFormValues, "repeat"> &
    Partial<Pick<TaskFormValues, "customInterval" | "customUnit">>;

/** Follows the server's rules, also for old routines that have no `repeatFrequency`. */
function repeatValues(schedule: Schedule): RepeatValues {
    const interval = Math.max(1, schedule.repeatInterval ?? 1);
    const every = (unit: CustomUnit, count = interval): RepeatValues => ({
        repeat: "custom",
        customInterval: String(count),
        customUnit: unit,
    });

    switch (schedule.repeatFrequency) {
        case "daily":
            return interval === 1 ? { repeat: "daily" } : every("days");
        case "weekly":
            return interval === 1 ? { repeat: "weekly" } : every("weeks");
        case "monthly":
            if (interval === 1) return { repeat: "monthly" };
            return interval % 12 === 0 ? every("years", interval / 12) : every("months");
        case "biweekly":
        case "bimonthly":
        case "yearly":
            return { repeat: schedule.repeatFrequency };
        default:
            if (schedule.repeatWeekdays?.length) return { repeat: "weekly" };
            if (interval > 1) return every("days");
            return { repeat: schedule.frequency === "monthly" ? "monthly" : "daily" };
    }
}

/** "L X V", "Cada 3 días", "Cada 2 semanas: L V". */
export function repeatSummary(schedule: Schedule): string {
    const values = scheduleToFormValues(schedule);
    const chosen = weekdayOptions.filter(({ value }) => values.weekdays.includes(value));
    const days = chosen.length === 7 ? "todos los días" : chosen.map(({ short }) => short).join(" ");

    switch (values.repeat) {
        case "daily":
            return "Todos los días";
        case "weekly":
            return chosen.length === 7 ? "Todos los días" : days;
        case "biweekly":
            return `Cada 2 semanas: ${days}`;
        case "monthly":
            return `Cada mes, el día ${parseDateString(values.date).getDate()}`;
        case "bimonthly":
            return `Cada 2 meses, el día ${parseDateString(values.date).getDate()}`;
        case "yearly":
            return "Cada año";
        case "custom": {
            const base = `Cada ${values.customInterval} ${customUnitLabels[values.customUnit]}`;
            return repeatsOnWeekdays(values) ? `${base}: ${days}` : base;
        }
    }
}

export function timeSummary(schedule: Schedule): string {
    const start = clockOf(schedule.startTime);
    const end = clockOf(schedule.endTime);
    if (start) {
        return end ? `${start} – ${end}` : start;
    }
    return schedule.durationMinutes ? `${schedule.durationMinutes} min` : "Cualquier hora";
}

export function goalSummary(schedule: Schedule): string | null {
    if (!schedule.targetCount) {
        return null;
    }
    const { goal, waterUnit } = scheduleToFormValues(schedule);
    return `${schedule.targetCount} ${goal === "water" ? waterUnit : "veces"}`;
}

/** Timed routines first, in clock order, then the rest by name. */
export function compareSchedules(first: Schedule, second: Schedule): number {
    const firstTime = clockOf(first.startTime) || "99";
    const secondTime = clockOf(second.startTime) || "99";
    return firstTime.localeCompare(secondTime) || first.title.localeCompare(second.title, "es");
}

export function lastDays(count: number): { from: string; to: string } {
    const to = todayDateString();
    return { from: addDays(to, 1 - count), to };
}

/** The form has no duration next to a start time, so it becomes an end time. */
function endOf(startTime: string, minutes: number): string {
    const end = startTime && minutes > 0 ? minutesOfDay(startTime) + minutes : 0;
    if (end === 0 || end >= 24 * 60) {
        return "";
    }
    return `${String(Math.floor(end / 60)).padStart(2, "0")}:${String(end % 60).padStart(2, "0")}`;
}

/** "22:30" from "22:30", "22:30:00" or "0000-01-01T22:30:00Z". */
function clockOf(value: string | undefined): string {
    if (!value) {
        return "";
    }
    return value.includes("T") ? value.slice(11, 16) : value.slice(0, 5);
}
