import type { TaskStatus } from "@/types/task";

/** Canonical priorities after FASE H migration. "high"/"low" are legacy DB values kept for display compat. */
export type Priority = "urgent" | "medium";
export type LegacyPriority = Priority | "high" | "low";

export type ScheduleFrequency = "daily" | "weekly" | "monthly" | "custom";

export type ScheduleStatus = "active" | "paused" | "cancelled";

export type LegacyRepeatFrequency =
    | ""
    | "daily"
    | "weekly"
    | "biweekly"
    | "monthly"
    | "bimonthly"
    | "yearly";

/** The server leaves out empty values. */
export interface Schedule {
    id: string;
    userId: string;
    createdBy: string;
    title: string;
    description?: string;
    startTime?: string;
    endTime?: string;
    startDate?: string;
    endDate?: string;
    durationMinutes?: number;
    targetCount?: number;
    isRequired?: boolean;
    repeating?: boolean;
    repeatFrequency?: LegacyRepeatFrequency;
    repeatWeekdays?: number[];
    repeatInterval?: number;
    frequency?: ScheduleFrequency;
    frequencyConfig?: Record<string, unknown>;
    category?: string;
    status: ScheduleStatus;
    priority: LegacyPriority;
}

export interface ScheduleHistory {
    entries: Array<{ task_id: string; date: string; status_level: TaskStatus }>;
    total: number;
    completed: number;
    percentage: number;
    current_streak: number;
    best_streak: number;
}

export interface CreateScheduleInput {
    owner_user_id?: string;
    title: string;
    description?: string;
    schedule_start_time?: string | null;
    schedule_end_time?: string | null;
    start_date?: string | null;
    end_date?: string | null;
    startDate?: string | null;
    endDate?: string | null;
    duration_minutes?: number | null;
    target_count?: number | null;
    required?: boolean;
    is_required?: boolean;
    repeating?: boolean;
    repeatFrequency?: LegacyRepeatFrequency;
    repeatWeekdays?: number[];
    repeatInterval?: number;
    frequency?: ScheduleFrequency;
    frequency_config?: Record<string, unknown>;
    category?: string;
    status?: ScheduleStatus;
    priority_level?: Priority;
}

export type UpdateScheduleInput = Partial<CreateScheduleInput>;
