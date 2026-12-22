import { createFileRoute, redirect } from "@tanstack/react-router";
import { getSessionUser } from "@/auth/useAuth";
import { AppShell } from "@/components/layout/AppShell";
import { CharacterAccountsPage } from "@/pages/CharacterAccountsPage";

export const Route = createFileRoute("/admin/characters")({
    component: RouteComponent,
    beforeLoad: async () => {
        const user = await getSessionUser();
        if (!user) {
            throw redirect({ to: "/login" });
        }
        if (user.role !== "superadmin") {
            throw redirect({ to: "/character" });
        }
    },
});

function RouteComponent() {
    return (
        <AppShell showBackButton title="Personajes">
            <CharacterAccountsPage />
        </AppShell>
    );
}
