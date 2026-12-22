import { createFileRoute, redirect } from "@tanstack/react-router";
import { checkAuth } from "@/auth/useAuth";
import { AppShell } from "@/components/layout/AppShell";
import { CharacterPage } from "@/pages/CharacterPage";

export const Route = createFileRoute("/character")({
    component: RouteComponent,
    beforeLoad: async () => {
        const isAuthenticated = await checkAuth();
        if (!isAuthenticated) {
            throw redirect({ to: "/login" });
        }
    },
});

function RouteComponent() {
    return (
        <AppShell title="Personaje">
            <CharacterPage />
        </AppShell>
    );
}
