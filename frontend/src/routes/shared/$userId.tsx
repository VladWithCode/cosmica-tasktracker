import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { SystemError } from "@/components/system/SystemError";
import { SystemWindow } from "@/components/system/SystemWindow";
import { accessForOwner } from "@/queries/owner";
import { getSharedWithMeOpts } from "@/queries/sharing";
import { useOwnerStore } from "@/stores/owner";

export const Route = createFileRoute("/shared/$userId")({
    component: RouteComponent,
});

/** Push messages and invitations land here. It selects the ally and opens their tasks. */
function RouteComponent() {
    const { userId } = Route.useParams();
    const navigate = useNavigate();
    const setOwner = useOwnerStore((state) => state.setOwner);
    // The grant can be newer than the cached list.
    const { data, error, isFetching, refetch } = useQuery({
        ...getSharedWithMeOpts,
        refetchOnMount: "always",
    });
    const hasAccess = data !== undefined && accessForOwner(userId, data).ownerId === userId;

    useEffect(() => {
        if (hasAccess) {
            setOwner(userId);
            void navigate({ to: "/tasks", replace: true });
        }
    }, [hasAccess, navigate, setOwner, userId]);

    return (
        <AppShell showBackButton title="Aliado">
            <main className="mx-auto min-h-full max-w-3xl px-4 pb-36 pt-6 sm:px-6">
                {isFetching || hasAccess ? (
                    <div
                        aria-label="Cargando datos del Sistema"
                        className="h-56 animate-pulse rounded-sm border border-primary/25 bg-card"
                        role="status"
                    />
                ) : error ? (
                    <SystemError message={error.message} onRetry={() => void refetch()} />
                ) : (
                    <SystemWindow
                        subtitle="No puedes ver las misiones de esta persona"
                        title="Sin acceso"
                        variant="alert"
                    >
                        <p className="text-foreground">
                            Esta persona no comparte sus misiones contigo, o retiró el acceso.
                        </p>
                        <Link
                            className="mt-4 inline-flex min-h-11 items-center font-semibold text-primary-text underline underline-offset-4"
                            to="/profile"
                        >
                            Ver mis aliados
                        </Link>
                    </SystemWindow>
                )}
            </main>
        </AppShell>
    );
}
