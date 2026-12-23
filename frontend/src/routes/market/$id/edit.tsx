import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { TicketEditPage } from "@/pages/TicketEditPage";

export const Route = createFileRoute("/market/$id/edit")({
    component: TicketEditRoute,
});

function TicketEditRoute() {
    const { id } = Route.useParams();

    return (
        <AppShell showBackButton title="Editar ticket">
            <TicketEditPage id={id} />
        </AppShell>
    );
}
