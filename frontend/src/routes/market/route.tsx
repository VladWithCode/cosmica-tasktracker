import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { getSessionUser } from "@/auth/useAuth";

export const Route = createFileRoute("/market")({
    component: Outlet,
    beforeLoad: async () => {
        const user = await getSessionUser();
        if (!user) {
            throw redirect({ to: "/login" });
        }
        return { userId: user.id };
    },
});
