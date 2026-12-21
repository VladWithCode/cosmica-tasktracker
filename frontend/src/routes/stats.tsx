import { createFileRoute, redirect } from "@tanstack/react-router";
import { checkAuth } from "@/auth/useAuth";
import type { StatsRange } from "@/lib/stats";
import { StatsPage } from "@/pages/StatsPage";

export const Route = createFileRoute("/stats")({
    component: RouteComponent,
    validateSearch: (search: Record<string, unknown>): { rango?: StatsRange } =>
        search.rango === "30-dias" || search.rango === "3-meses" ? { rango: search.rango } : {},
    beforeLoad: async () => {
        const isAuthenticated = await checkAuth();
        if (!isAuthenticated) {
            throw redirect({ to: "/login" });
        }
    },
});

function RouteComponent() {
    const { rango = "7-dias" } = Route.useSearch();
    const navigate = Route.useNavigate();

    return (
        <StatsPage
            onRangeChange={(range) =>
                void navigate({ replace: true, search: range === "7-dias" ? {} : { rango: range } })
            }
            range={rango}
        />
    );
}
