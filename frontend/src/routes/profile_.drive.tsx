import { useEffect, useRef } from "react";
import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { checkAuth } from "@/auth/useAuth";
import { AppShell } from "@/components/layout/AppShell";
import { useConnectDrive } from "@/queries/drive";

interface DriveReturnSearch {
    code?: string;
    state?: string;
    error?: string;
}

/** Google returns here after its sign-in, with a code or an error in the address. */
export const Route = createFileRoute("/profile_/drive")({
    component: DriveReturn,
    validateSearch: (search): DriveReturnSearch => ({
        code: toText(search.code),
        state: toText(search.state),
        error: toText(search.error),
    }),
    beforeLoad: async () => {
        const isAuthenticated = await checkAuth();
        if (!isAuthenticated) {
            throw redirect({ to: "/login" });
        }
    },
});

function DriveReturn() {
    const { code, state, error } = Route.useSearch();
    const navigate = useNavigate();
    const { mutateAsync: connect } = useConnectDrive();
    const hasStarted = useRef(false);

    useEffect(() => {
        // The code works only once, and StrictMode runs effects twice.
        if (hasStarted.current) {
            return;
        }
        hasStarted.current = true;

        const goBack = () => void navigate({ to: "/profile", replace: true });
        if (code && state) {
            // Callbacks given to `mutate` are lost when StrictMode mounts again; the promise is not.
            void connect({ code, state })
                .catch(() => undefined)
                .finally(goBack);
            return;
        }
        toast.error(
            error === "access_denied"
                ? "Cancelaste el permiso en Google. Drive no se conectó."
                : "Google no completó la conexión.",
        );
        goBack();
    }, [code, connect, error, navigate, state]);

    return (
        <AppShell title="Jugador">
            <p
                className="flex items-center justify-center gap-2 px-4 py-16 text-muted-foreground"
                role="status"
            >
                <Loader2 aria-hidden className="size-5 animate-spin" />
                Conectando con Google Drive…
            </p>
        </AppShell>
    );
}

function toText(value: unknown) {
    return value === undefined || value === null ? undefined : String(value);
}
