import { describe, expect, it } from "vitest";
import { goalSummary, repeatSummary, scheduleToFormValues, timeSummary } from "./schedules";
import { defaultTaskFormValues, taskFormSchema, toScheduleInput, type TaskFormValues } from "./schemas/taskForm";
import type { Schedule } from "@/types/schedule";

function schedule(overrides: Partial<Schedule> = {}): Schedule {
    return {
        id: "s",
        userId: "u",
        createdBy: "u",
        title: "Correr",
        startDate: "2026-12-21T00:00:00Z",
        repeatFrequency: "daily",
        repeatInterval: 1,
        status: "active",
        priority: "medium",
        ...overrides,
    };
}

/** What the server returns for a form that was saved. */
function saved(values: TaskFormValues): Schedule {
    const input = toScheduleInput(values);
    return schedule({
        title: input.title,
        startDate: `${input.start_date}T00:00:00Z`,
        endDate: input.end_date ? `${input.end_date}T00:00:00Z` : undefined,
        startTime: input.schedule_start_time ? `0000-01-01T${input.schedule_start_time}:00Z` : undefined,
        endTime: input.schedule_end_time ? `0000-01-01T${input.schedule_end_time}:00Z` : undefined,
        durationMinutes: input.duration_minutes ?? undefined,
        targetCount: input.target_count ?? undefined,
        repeatFrequency: input.repeatFrequency,
        repeatInterval: input.repeatInterval,
        repeatWeekdays: input.repeatWeekdays,
        frequency: input.frequency,
        frequencyConfig: input.frequency_config,
        category: input.category,
        priority: input.priority_level,
        isRequired: input.is_required,
    });
}

describe("scheduleToFormValues", () => {
    const base = { ...defaultTaskFormValues("2026-12-21", null), kind: "routine" as const, title: "Correr" };

    it.each<[string, Partial<TaskFormValues>]>([
        ["weekly with hours", { repeat: "weekly", weekdays: [1, 5], timeMode: "time", startTime: "07:00", endTime: "08:00" }],
        ["biweekly", { repeat: "biweekly", endDate: "2027-01-31" }],
        ["bimonthly", { repeat: "bimonthly", timeMode: "duration", durationMinutes: "45" }],
        ["every 2 years", { repeat: "custom", customInterval: "2", customUnit: "years" }],
        ["every 3 weeks", { repeat: "custom", customInterval: "3", customUnit: "weeks", weekdays: [2] }],
        ["water", { goal: "water", targetCount: "2", waterUnit: "litros", waterReminder: true, category: "Hidratación" }],
        ["count, urgent and required", { goal: "count", targetCount: "5", priority: "urgent", isRequired: true }],
    ])("keeps %s after saving and opening again", (_name, changes) => {
        const values = taskFormSchema.parse({ ...base, ...changes });
        expect(toScheduleInput(scheduleToFormValues(saved(values)))).toEqual(toScheduleInput(values));
    });

    it("keeps the length of a routine that has a start and a duration", () => {
        const values = scheduleToFormValues(schedule({ startTime: "0000-01-01T09:30:00Z", durationMinutes: 45 }));
        expect(values).toMatchObject({ timeMode: "time", startTime: "09:30", endTime: "10:15" });
    });

    it("reads old routines without a repeat frequency like the server does", () => {
        const old = { repeatFrequency: undefined, repeatInterval: undefined };
        expect(scheduleToFormValues(schedule({ ...old, repeatWeekdays: [3] })).repeat).toBe("weekly");
        expect(scheduleToFormValues(schedule({ ...old, frequency: "monthly" })).repeat).toBe("monthly");
    });
});

describe("summaries", () => {
    it("describes repeat, time and goal", () => {
        expect(repeatSummary(schedule({ repeatFrequency: "weekly", repeatWeekdays: [5, 1] }))).toBe("L V");
        expect(repeatSummary(schedule({ repeatInterval: 3 }))).toBe("Cada 3 días");
        expect(repeatSummary(schedule({ repeatFrequency: "monthly" }))).toBe("Cada mes, el día 21");
        expect(timeSummary(schedule({ startTime: "0000-01-01T07:00:00Z" }))).toBe("07:00");
        expect(timeSummary(schedule())).toBe("Cualquier hora");
        expect(goalSummary(schedule({ targetCount: 8, frequencyConfig: { waterUnit: "vasos" } }))).toBe("8 vasos");
        expect(goalSummary(schedule({ targetCount: 3 }))).toBe("3 veces");
    });
});
