import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { NotesCalendar } from "@/components/notes/NotesCalendar";
import { NotesDay } from "@/components/notes/NotesDay";
import { isValidDateString } from "@/lib/date";

export const Route = createFileRoute("/notes/history")({
    component: NotesHistoryRoute,
    validateSearch: (search: Record<string, unknown>): { date?: string } =>
        isValidDateString(search.date) ? { date: search.date } : {},
});

function NotesHistoryRoute() {
    const { date } = Route.useSearch();

    return (
        <AppShell showBackButton title="Bitácora">
            {date ? <NotesDay date={date} /> : <NotesCalendar />}
        </AppShell>
    );
}
