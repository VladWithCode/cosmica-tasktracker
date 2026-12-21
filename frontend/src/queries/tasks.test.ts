import { describe, expect, it } from "vitest";
import { toDateString } from "@/lib/date";
import { hydrateTask } from "./tasks";

describe("hydrateTask", () => {
    it("reads schedule times as clock readings and the date as the server's day", () => {
        const response: unknown = {
            id: "task",
            date: "2026-12-21T22:28:45-06:00",
            startTime: "2026-12-21T22:15:00Z",
            endTime: "2026-12-21T23:15:00Z",
        };
        const task = hydrateTask(response as Parameters<typeof hydrateTask>[0]);

        expect(toDateString(task.date)).toBe("2026-12-21");
        expect([task.startTime?.getHours(), task.startTime?.getMinutes()]).toEqual([22, 15]);
        expect([task.endTime?.getHours(), task.endTime?.getMinutes()]).toEqual([23, 15]);
    });
});
