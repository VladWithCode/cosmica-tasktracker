import { createFileRoute, redirect } from "@tanstack/react-router";
import { checkAuth } from "@/auth/useAuth";
import { AgendaCalendar } from "@/components/agenda/AgendaCalendar";
import { AgendaDay } from "@/components/agenda/AgendaDay";
import { AppShell } from "@/components/layout/AppShell";
import { isValidDateString } from "@/lib/date";

export const Route = createFileRoute("/agenda")({
    component: AgendaRoute,
    validateSearch: (search: Record<string, unknown>): { date?: string } =>
        isValidDateString(search.date) ? { date: search.date } : {},
    beforeLoad: async () => {
        const isAuthenticated = await checkAuth();
        if (!isAuthenticated) {
            throw redirect({ to: "/login" });
        }
    },
});

function AgendaRoute() {
    const { date } = Route.useSearch();

    return (
        <AppShell ownerSwitcher title="Itinerario">
            {date ? <AgendaDay date={date} /> : <AgendaCalendar />}
        </AppShell>
    );
}
