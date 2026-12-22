import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { getNotesHistoryOpts } from "@/queries/notes";
import { getTaskHistoryOpts } from "@/queries/tasks";

export type DayMarkerTone = "complete" | "active" | "muted";

/** Activity of one day, as shown on the month grid and the week strip. */
export interface DayMarker {
    count: number;
    tone: DayMarkerTone;
    /** Accessible description, e.g. "3 misiones, 100% completadas". */
    label: string;
}

export interface DayRange {
    from: string;
    to: string;
}

export interface DayMarkers {
    byDate: Map<string, DayMarker>;
    isFetching: boolean;
    isError: boolean;
}

export function useTaskMarkers(range: DayRange, ownerId: string | null): DayMarkers {
    const options = getTaskHistoryOpts(range, ownerId);
    const { data, isError, isFetching } = useQuery({
        ...options,
        // Keeps the marks of the days that stay on screen, unless they belong to another person.
        placeholderData: (previous, previousQuery) =>
            previousQuery?.queryKey.at(-3) === options.queryKey.at(-3) ? previous : undefined,
    });

    const byDate = useMemo(() => {
        const markers = new Map<string, DayMarker>();
        for (const day of data?.days ?? []) {
            if (day.total > 0) {
                markers.set(day.date, {
                    count: day.total,
                    tone: day.percentage >= 100 ? "complete" : day.percentage > 0 ? "active" : "muted",
                    label: `${day.total} ${day.total === 1 ? "misión" : "misiones"}, ${day.percentage}% completadas`,
                });
            }
        }
        return markers;
    }, [data]);

    return { byDate, isError, isFetching };
}

export function useNoteMarkers(range: DayRange): DayMarkers {
    const { data, isError, isFetching } = useQuery(getNotesHistoryOpts(range));

    const byDate = useMemo(() => {
        const markers = new Map<string, DayMarker>();
        for (const day of data?.days ?? []) {
            if (day.total > 0) {
                markers.set(day.date, {
                    count: day.total,
                    tone: "active",
                    label: `${day.total} ${day.total === 1 ? "entrada" : "entradas"}`,
                });
            }
        }
        return markers;
    }, [data]);

    return { byDate, isError, isFetching };
}
