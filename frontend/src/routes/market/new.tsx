import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { TicketNewPage } from "@/pages/TicketNewPage";

export const Route = createFileRoute("/market/new")({
    component: NewTicketRoute,
});

function NewTicketRoute() {
    const { userId } = Route.useRouteContext();

    return (
        <AppShell showBackButton title="Nueva compra">
            <TicketNewPage userId={userId} />
        </AppShell>
    );
}
