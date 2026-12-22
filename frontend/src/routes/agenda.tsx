import { createFileRoute, redirect } from "@tanstack/react-router";
import { checkAuth } from "@/auth/useAuth";
import { AgendaDay } from "@/components/agenda/AgendaDay";
import { AppShell } from "@/components/layout/AppShell";
import { isValidDateString, todayDateString } from "@/lib/date";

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
    const navigate = Route.useNavigate();

    return (
        <AppShell ownerSwitcher title="Itinerario">
            <AgendaDay
                date={date ?? todayDateString()}
                onSelectDate={(next) =>
                    void navigate({
                        search: next === todayDateString() ? {} : { date: next },
                        replace: true,
                    })
                }
            />
        </AppShell>
    );
}
