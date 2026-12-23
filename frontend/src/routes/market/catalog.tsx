import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { MarketCatalogPage } from "@/pages/MarketCatalogPage";

export const Route = createFileRoute("/market/catalog")({
    component: MarketCatalogRoute,
});

function MarketCatalogRoute() {
    return (
        <AppShell showBackButton title="Catálogo">
            <MarketCatalogPage />
        </AppShell>
    );
}
