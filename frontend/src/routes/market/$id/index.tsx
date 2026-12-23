import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { TicketDetailPage } from "@/pages/TicketDetailPage";

export const Route = createFileRoute("/market/$id/")({
    component: TicketRoute,
});

function TicketRoute() {
    const { id } = Route.useParams();

    return (
        <AppShell showBackButton title="Mercado">
            <TicketDetailPage id={id} />
        </AppShell>
    );
}
