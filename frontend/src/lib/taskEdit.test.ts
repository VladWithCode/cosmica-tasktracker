import { describe, expect, it } from "vitest";
import { taskEditChanges, taskEditSchema, type TaskEditValues } from "./taskEdit";

const original: TaskEditValues = {
    scope: "today",
    title: "Correr",
    description: "Parque",
    date: "2026-12-21",
    startTime: "09:00",
    endTime: "",
    durationMinutes: "",
    targetCount: "3",
    priority: "medium",
    isRequired: false,
    category: "Salud",
};

describe("task edit", () => {
    it("sends only what changed", () => {
        const changes = taskEditChanges(original, {
            ...original,
            startTime: "10:30",
            targetCount: "5",
            category: "",
        });
        expect(changes).toEqual({ schedule_start_time: "10:30", targetCount: 5, category: "" });
        expect(taskEditChanges(original, { ...original, scope: "routine" })).toEqual({});
    });

    it("rejects clearing a value that the server would keep", () => {
        const result = taskEditSchema(original).safeParse({ ...original, startTime: "", targetCount: "" });
        expect(result.error?.issues.map((issue) => issue.path[0])).toEqual(["startTime", "targetCount"]);
        expect(taskEditSchema(original).safeParse({ ...original, description: "" }).success).toBe(true);
    });
});
