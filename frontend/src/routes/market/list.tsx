import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { ShoppingListPage } from "@/pages/ShoppingListPage";

export const Route = createFileRoute("/market/list")({
    component: ShoppingListRoute,
});

function ShoppingListRoute() {
    const { userId } = Route.useRouteContext();

    return (
        <AppShell title="Mercado">
            <ShoppingListPage userId={userId} />
        </AppShell>
    );
}
