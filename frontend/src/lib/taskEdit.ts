import { z } from "zod";
import { toClock, toDateString } from "@/lib/date";
import type { Task, UpdateTaskInput } from "@/types/task";

const wholeNumber = (max: number) =>
    z
        .string()
        .refine(
            (value) => value === "" || (/^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= max),
            `Usa un número entre 1 y ${max}`,
        );

const taskEditFields = z.object({
    scope: z.enum(["today", "routine"]),
    title: z.string().trim().min(1, "Escribe un título").max(120, "Usa máximo 120 caracteres"),
    description: z.string().trim().max(500, "Usa máximo 500 caracteres"),
    date: z.string().min(1, "Elige una fecha"),
    startTime: z.string(),
    endTime: z.string(),
    durationMinutes: wholeNumber(1440),
    targetCount: wholeNumber(100),
    priority: z.enum(["urgent", "medium"]),
    isRequired: z.boolean(),
    category: z.string().trim().max(60, "Usa máximo 60 caracteres"),
});

export type TaskEditValues = z.infer<typeof taskEditFields>;

/** The server ignores an empty value for these, so clearing one would silently do nothing. */
const notClearable = ["startTime", "endTime", "durationMinutes", "targetCount"] as const;

export function taskEditSchema(original: TaskEditValues) {
    return taskEditFields.superRefine((values, context) => {
        for (const field of notClearable) {
            if (original[field] && !values[field]) {
                context.addIssue({
                    code: "custom",
                    path: [field],
                    message: "Este dato se puede cambiar, pero no quitar",
                });
            }
        }
        if (values.startTime && values.endTime && values.endTime <= values.startTime) {
            context.addIssue({
                code: "custom",
                path: ["endTime"],
                message: "Debe terminar después de empezar",
            });
        }
    });
}

export function taskEditValues(task: Task): TaskEditValues {
    return {
        scope: "today",
        title: task.title,
        description: task.description ?? "",
        date: toDateString(task.date),
        startTime: task.startTime ? toClock(task.startTime) : "",
        endTime: task.endTime ? toClock(task.endTime) : "",
        durationMinutes: task.duration ? String(task.duration) : "",
        targetCount: task.targetCount ? String(task.targetCount) : "",
        priority: task.priority === "urgent" || task.priority === "high" ? "urgent" : "medium",
        isRequired: task.isRequired,
        category: task.category ?? "",
    };
}

/** The server stores every field it receives as an override for the day, so send only changes. */
export function taskEditChanges(original: TaskEditValues, values: TaskEditValues): UpdateTaskInput {
    const changed = (key: keyof TaskEditValues) => original[key] !== values[key];

    return {
        ...(changed("title") && { title: values.title }),
        ...(changed("description") && { description: values.description }),
        ...(changed("date") && { date: values.date }),
        ...(changed("startTime") && { schedule_start_time: values.startTime }),
        ...(changed("endTime") && { schedule_end_time: values.endTime }),
        ...(changed("durationMinutes") && { duration_minutes: Number(values.durationMinutes) }),
        ...(changed("targetCount") && { targetCount: Number(values.targetCount) }),
        ...(changed("priority") && { priority_level: values.priority }),
        ...(changed("isRequired") && { is_required: values.isRequired }),
        ...(changed("category") && { category: values.category }),
    };
}
