import { z } from "zod";
import { parseDateString } from "@/lib/date";
import type { CreateScheduleInput, LegacyRepeatFrequency, ScheduleFrequency } from "@/types/schedule";

const repeatPatterns = [
    "daily",
    "weekly",
    "biweekly",
    "monthly",
    "bimonthly",
    "yearly",
    "custom",
] as const;
const customUnits = ["days", "weeks", "months", "years"] as const;

export type RepeatPattern = (typeof repeatPatterns)[number];
export type CustomUnit = (typeof customUnits)[number];

export const priorityOptions = [
    { value: "medium", label: "Casual" },
    { value: "urgent", label: "Urgente" },
] as const;

export const weekdayOptions = [
    { value: 1, short: "L", label: "Lunes" },
    { value: 2, short: "M", label: "Martes" },
    { value: 3, short: "X", label: "Miércoles" },
    { value: 4, short: "J", label: "Jueves" },
    { value: 5, short: "V", label: "Viernes" },
    { value: 6, short: "S", label: "Sábado" },
    { value: 0, short: "D", label: "Domingo" },
];

export const waterTargets = { vasos: "8", litros: "2" };

export const waterPreset = { title: "Tomar agua", category: "Hidratación" };

export const customUnitLabels: Record<CustomUnit, string> = {
    days: "días",
    weeks: "semanas",
    months: "meses",
    years: "años",
};

export const taskFormSchema = z
    .object({
        kind: z.enum(["once", "routine"]),
        title: z.string().trim().min(1, "Escribe un título").max(120, "Usa máximo 120 caracteres"),
        description: z.string().trim().max(500, "Usa máximo 500 caracteres"),
        date: z.string().min(1, "Elige una fecha"),
        endDate: z.string(),
        timeMode: z.enum(["anytime", "time", "duration"]),
        startTime: z.string(),
        endTime: z.string(),
        durationMinutes: z.string(),
        repeat: z.enum(repeatPatterns),
        weekdays: z.array(z.number()),
        customInterval: z.string(),
        customUnit: z.enum(customUnits),
        goal: z.enum(["none", "count", "water"]),
        targetCount: z.string(),
        waterUnit: z.enum(["vasos", "litros"]),
        waterReminder: z.boolean(),
        priority: z.enum(["urgent", "medium"]),
        isRequired: z.boolean(),
        category: z.string().trim().max(60, "Usa máximo 60 caracteres"),
        ownerId: z.string(),
    })
    .superRefine((values, context) => {
        const reject = (field: keyof typeof values, message: string) =>
            context.addIssue({ code: "custom", path: [field], message });

        if (values.timeMode === "time") {
            if (!values.startTime) {
                reject("startTime", "Elige la hora de inicio");
            } else if (values.endTime && values.endTime <= values.startTime) {
                reject("endTime", "Debe terminar después de empezar");
            }
        }
        if (values.timeMode === "duration" && !isWholeNumber(values.durationMinutes, 1440)) {
            reject("durationMinutes", "Usa entre 1 y 1440 minutos");
        }
        if (values.goal !== "none" && !isWholeNumber(values.targetCount, 100)) {
            reject("targetCount", "Usa un número entre 1 y 100");
        }
        if (values.kind === "routine") {
            if (repeatsOnWeekdays(values) && values.weekdays.length === 0) {
                reject("weekdays", "Elige al menos un día");
            }
            if (values.repeat === "custom" && !isWholeNumber(values.customInterval, 365)) {
                reject("customInterval", "Usa un número entre 1 y 365");
            }
            if (values.endDate && values.endDate < values.date) {
                reject("endDate", "Debe ser igual o posterior al inicio");
            }
        }
    });

export type TaskFormValues = z.infer<typeof taskFormSchema>;

export function defaultTaskFormValues(date: string, ownerId: string | null): TaskFormValues {
    return {
        kind: "once",
        title: "",
        description: "",
        date,
        endDate: "",
        timeMode: "anytime",
        startTime: "",
        endTime: "",
        durationMinutes: "",
        repeat: "daily",
        weekdays: [parseDateString(date).getDay()],
        customInterval: "3",
        customUnit: "days",
        goal: "none",
        targetCount: "",
        waterUnit: "vasos",
        waterReminder: false,
        priority: "medium",
        isRequired: false,
        category: "",
        ownerId: ownerId ?? "",
    };
}

export function repeatsOnWeekdays(values: Pick<TaskFormValues, "repeat" | "customUnit">): boolean {
    return (
        values.repeat === "weekly" ||
        values.repeat === "biweekly" ||
        (values.repeat === "custom" && values.customUnit === "weeks")
    );
}

/** Dates and times are clock readings labelled UTC, which is how the server stores them. */
export function toTaskBody(values: TaskFormValues) {
    const timed = values.timeMode === "time";

    return {
        owner_user_id: values.ownerId || undefined,
        title: values.title,
        description: values.description || undefined,
        category: values.category || undefined,
        startDate: `${values.date}T00:00:00Z`,
        startTime: timed ? `${values.date}T${values.startTime}:00Z` : undefined,
        endTime: timed && values.endTime ? `${values.date}T${values.endTime}:00Z` : undefined,
        durationMinutes:
            values.timeMode === "duration" ? Number(values.durationMinutes) : undefined,
        targetCount: values.goal === "none" ? undefined : Number(values.targetCount),
        priority: values.priority,
        required: values.isRequired,
        isRequired: values.isRequired,
        repeating: false,
        frequency: "custom",
        frequencyConfig: { singleInstance: true },
    };
}

export function toScheduleInput(values: TaskFormValues): CreateScheduleInput {
    const timed = values.timeMode === "time";
    const custom = values.repeat === "custom";

    return {
        owner_user_id: values.ownerId || undefined,
        title: values.title,
        description: values.description,
        category: values.category,
        start_date: values.date,
        end_date: values.endDate || undefined,
        schedule_start_time: timed ? values.startTime : null,
        schedule_end_time: timed && values.endTime ? values.endTime : null,
        duration_minutes: values.timeMode === "duration" ? Number(values.durationMinutes) : null,
        target_count: values.goal === "none" ? null : Number(values.targetCount),
        priority_level: values.priority,
        is_required: values.isRequired,
        repeating: true,
        frequency: frequencyOf[values.repeat],
        repeatFrequency: repeatFrequencyOf(values),
        repeatInterval: custom
            ? Number(values.customInterval) * (values.customUnit === "years" ? 12 : 1)
            : defaultInterval[values.repeat],
        repeatWeekdays: repeatsOnWeekdays(values) ? [...values.weekdays].sort() : [],
        frequency_config: {
            pattern: values.repeat,
            ...(custom && {
                customInterval: Number(values.customInterval),
                customUnit: values.customUnit,
            }),
            ...(values.goal === "water" && {
                waterUnit: values.waterUnit,
                waterReminder: values.waterReminder,
            }),
        },
    };
}

const frequencyOf: Record<RepeatPattern, ScheduleFrequency> = {
    daily: "daily",
    weekly: "weekly",
    biweekly: "custom",
    monthly: "monthly",
    bimonthly: "custom",
    yearly: "custom",
    custom: "custom",
};

const defaultInterval: Record<RepeatPattern, number> = {
    daily: 1,
    weekly: 1,
    biweekly: 2,
    monthly: 1,
    bimonthly: 2,
    yearly: 1,
    custom: 1,
};

/** The server ignores the interval of yearly repeats, so years are sent as months. */
const customFrequency: Record<CustomUnit, LegacyRepeatFrequency> = {
    days: "daily",
    weeks: "weekly",
    months: "monthly",
    years: "monthly",
};

function repeatFrequencyOf({ repeat, customUnit }: TaskFormValues): LegacyRepeatFrequency {
    return repeat === "custom" ? customFrequency[customUnit] : repeat;
}

function isWholeNumber(value: string, max: number) {
    return /^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= max;
}
