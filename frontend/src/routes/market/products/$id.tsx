import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { ProductPage } from "@/pages/ProductPage";

export const Route = createFileRoute("/market/products/$id")({
    component: ProductRoute,
});

function ProductRoute() {
    const { id } = Route.useParams();

    return (
        <AppShell showBackButton title="Producto">
            <ProductPage id={id} key={id} />
        </AppShell>
    );
}
