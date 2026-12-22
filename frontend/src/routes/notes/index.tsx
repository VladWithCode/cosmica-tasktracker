import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { NotesDay } from "@/components/notes/NotesDay";
import { todayDateString } from "@/lib/date";

export const Route = createFileRoute("/notes/")({
    component: NotesIndexRoute,
});

function NotesIndexRoute() {
    return (
        <AppShell title="Bitácora">
            <NotesDay date={todayDateString()} />
        </AppShell>
    );
}
