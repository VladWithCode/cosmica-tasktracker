import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { isValidDateString, todayDateString } from "@/lib/date";
import { MarketPage } from "@/pages/MarketPage";

export const Route = createFileRoute("/market/")({
    component: MarketRoute,
    validateSearch: (search: Record<string, unknown>): { month?: string } =>
        typeof search.month === "string" && isValidDateString(`${search.month}-01`)
            ? { month: search.month }
            : {},
});

function MarketRoute() {
    const { month = todayDateString().slice(0, 7) } = Route.useSearch();

    return (
        <AppShell title="Mercado">
            <MarketPage month={month} />
        </AppShell>
    );
}
