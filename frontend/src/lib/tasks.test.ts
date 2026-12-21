import { describe, expect, it } from "vitest";
import { groupTodayTasks, isSettled, statusForCount, summarizeDay } from "./tasks";
import { feedItem } from "./testing";

describe("isSettled", () => {
    it("is true for every final status, dismissed included", () => {
        expect((["completed", "skipped", "failed", "dismissed"] as const).every(isSettled)).toBe(true);
        expect((["pending", "in_progress"] as const).some(isSettled)).toBe(false);
    });
});

describe("statusForCount", () => {
    it("completes at the target", () => {
        expect(statusForCount(8, 8, "pending")).toBe("completed");
    });

    it("reopens a completed counter that drops below its target", () => {
        expect(statusForCount(7, 8, "completed")).toBe("in_progress");
        expect(statusForCount(0, 8, "completed")).toBe("pending");
    });

    it("keeps the status otherwise", () => {
        expect(statusForCount(3, 8, "skipped")).toBe("skipped");
        expect(statusForCount(3, null, "pending")).toBe("pending");
    });
});

describe("groupTodayTasks", () => {
    it("pins open required tasks and folds settled ones away", () => {
        const groups = groupTodayTasks([
            feedItem({ id: "open" }),
            feedItem({ id: "required-late", is_required: true, schedule_start_time: "18:00" }),
            feedItem({ id: "required-early", is_required: true, schedule_start_time: "09:30" }),
            feedItem({ id: "required-done", is_required: true, status_level: "completed" }),
            feedItem({ id: "dismissed", status_level: "dismissed", schedule_start_time: "08:00" }),
        ]);
        expect(groups.required.map((task) => task.id)).toEqual(["required-early", "required-late"]);
        expect(groups.open.map((task) => task.id)).toEqual(["open"]);
        expect(groups.settled.map((task) => task.id)).toEqual(["dismissed", "required-done"]);
    });
});

describe("summarizeDay", () => {
    it("counts dismissed tasks in the total", () => {
        const summary = summarizeDay([
            feedItem({ status_level: "completed" }),
            feedItem({ status_level: "dismissed" }),
            feedItem({ status_level: "dismissed" }),
        ]);
        expect(summary).toMatchObject({ total: 3, completed: 1, dismissed: 2, percentage: 33.3 });
    });
});
