import { describe, expect, it } from "vitest";
import {
    defaultTaskFormValues,
    taskFormSchema,
    toScheduleInput,
    toTaskBody,
    type TaskFormValues,
} from "./taskForm";

function check(overrides: Partial<TaskFormValues>) {
    return taskFormSchema.safeParse({
        ...defaultTaskFormValues("2026-12-21", null),
        title: "Correr",
        ...overrides,
    });
}

function valid(overrides: Partial<TaskFormValues>) {
    const result = check(overrides);
    if (!result.success) throw result.error;
    return result.data;
}

const issueFields = (overrides: Partial<TaskFormValues>) =>
    check(overrides).error?.issues.map((issue) => issue.path[0]);

describe("taskFormSchema", () => {
    it("asks only for what the chosen options need", () => {
        expect(check({ durationMinutes: "x", targetCount: "x", customInterval: "" }).success).toBe(true);
        expect(issueFields({ title: "  " })).toEqual(["title"]);
        expect(issueFields({ timeMode: "time" })).toEqual(["startTime"]);
        expect(issueFields({ timeMode: "time", startTime: "10:00", endTime: "09:00" })).toEqual(["endTime"]);
        expect(issueFields({ timeMode: "duration" })).toEqual(["durationMinutes"]);
        expect(issueFields({ goal: "count", targetCount: "0" })).toEqual(["targetCount"]);
        expect(issueFields({ kind: "routine", repeat: "biweekly", weekdays: [] })).toEqual(["weekdays"]);
        expect(issueFields({ kind: "routine", endDate: "2026-12-20" })).toEqual(["endDate"]);
    });
});

describe("toTaskBody", () => {
    it("sends a one-day task with clock readings labelled UTC", () => {
        const body = toTaskBody(
            valid({ timeMode: "time", startTime: "16:00", goal: "count", targetCount: "3", ownerId: "ana" }),
        );
        expect(body).toMatchObject({
            startDate: "2026-12-21T00:00:00Z",
            startTime: "2026-12-21T16:00:00Z",
            endTime: undefined,
            targetCount: 3,
            repeating: false,
            frequency: "custom",
            frequencyConfig: { singleInstance: true },
            owner_user_id: "ana",
        });
    });
});

describe("toScheduleInput", () => {
    it("combines water with weekdays", () => {
        const input = toScheduleInput(
            valid({
                kind: "routine",
                repeat: "weekly",
                weekdays: [5, 1],
                goal: "water",
                targetCount: "2",
                waterUnit: "litros",
                waterReminder: true,
            }),
        );
        expect(input).toMatchObject({
            start_date: "2026-12-21",
            repeatFrequency: "weekly",
            repeatWeekdays: [1, 5],
            repeatInterval: 1,
            target_count: 2,
            frequency_config: { waterUnit: "litros", waterReminder: true },
        });
    });

    it("sends every few years as months, because the server has no yearly interval", () => {
        const input = toScheduleInput(
            valid({ kind: "routine", repeat: "custom", customInterval: "2", customUnit: "years" }),
        );
        expect(input).toMatchObject({
            repeatFrequency: "monthly",
            repeatInterval: 24,
            frequency_config: { customInterval: 2, customUnit: "years" },
        });
    });
});
