import type { TaskFeedItem } from "@/types/task";

/** Feed item for tests; override what the case needs. */
export function feedItem(overrides: Partial<TaskFeedItem> = {}): TaskFeedItem {
    return {
        created_at: "2026-12-21T12:00:00Z",
        current_count: 0,
        id: "task",
        is_required: false,
        priority_level: "medium",
        schedule_id: "schedule",
        status_level: "pending",
        title: "Leer",
        ...overrides,
    };
}
