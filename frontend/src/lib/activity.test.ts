import { describe, expect, it } from "vitest";
import { timeAgo, toActivity } from "./activity";

describe("activity", () => {
    it("merges reminders and invitations, newest first", () => {
        const ping = {
            id: "p",
            task_id: "t",
            task_title: "Leer",
            sender_user_id: "u",
            sender_username: "ana",
            sender_fullname: "",
            notification_sent: false,
            read_at: "2026-12-21T12:00:00Z",
        };
        const items = toActivity(
            [
                { ...ping, created_at: "2026-12-21T10:00:00Z" },
                { ...ping, id: "p2", read_at: null, created_at: "2026-12-21T12:00:00Z" },
            ],
            [
                {
                    id: "i",
                    grant_id: "g",
                    owner_user_id: "o",
                    owner_username: "leo",
                    owner_fullname: "Leo Paz",
                    access_level: "view",
                    created_at: "2026-12-21T11:00:00Z",
                },
            ],
        );
        expect(items.map((item) => [item.id, item.isUnread])).toEqual([["p2", true], ["i", true], ["p", false]]);
        expect(items[0]).toMatchObject({ title: "ana te recordó «Leer»", taskId: "t" });
        expect(items[1]).toMatchObject({ title: "Leo Paz compartió sus misiones contigo", ownerId: "o" });
    });

    it("says how long ago in words", () => {
        const now = Date.parse("2026-12-21T12:00:00Z");
        expect(timeAgo("2026-12-21T11:55:00Z", now)).toBe("hace 5 minutos");
        expect(timeAgo("2026-12-21T12:00:30Z", now)).toBe("este minuto");
        expect(timeAgo("2026-12-21T09:00:00Z", now)).toBe("hace 3 horas");
        expect(timeAgo("2026-12-20T12:00:00Z", now)).toBe("ayer");
    });
});
