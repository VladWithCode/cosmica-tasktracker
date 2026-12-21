import { createFileRoute, redirect } from "@tanstack/react-router";
import { checkAuth } from "@/auth/useAuth";
import { LoginPage } from "@/pages/LoginPage";

export const Route = createFileRoute("/login")({
    component: LoginPage,
    beforeLoad: async () => {
        const isAuthenticated = await checkAuth();
        if (isAuthenticated) {
            throw redirect({ to: "/tasks" });
        }
    },
});
