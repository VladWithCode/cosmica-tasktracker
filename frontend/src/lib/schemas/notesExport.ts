import { z } from "zod";
import { lastDays, todayDateString } from "@/lib/date";

export const notesExportSchema = z
    .object({
        scope: z.enum(["all", "today", "range"]),
        from: z.string(),
        to: z.string(),
    })
    .superRefine(({ scope, from, to }, context) => {
        if (scope !== "range") {
            return;
        }
        const today = todayDateString();
        for (const [field, date] of [["from", from], ["to", to]] as const) {
            if (!date) {
                context.addIssue({ code: "custom", message: "Elige una fecha", path: [field] });
            } else if (date > today) {
                context.addIssue({ code: "custom", message: "La fecha no puede ser futura", path: [field] });
            }
        }
        if (from && to && from > to) {
            context.addIssue({ code: "custom", message: "Debe ser igual o posterior a la inicial", path: ["to"] });
        }
    });

export type NotesExportValues = z.infer<typeof notesExportSchema>;

export function emptyNotesExport(): NotesExportValues {
    return { scope: "all", ...lastDays(7) };
}

/** The days to ask the server for, or null for every note. */
export function toExportRange({ scope, from, to }: NotesExportValues): { from: string; to: string } | null {
    switch (scope) {
        case "all":
            return null;
        case "today": {
            const today = todayDateString();
            return { from: today, to: today };
        }
        case "range":
            return { from, to };
    }
}
