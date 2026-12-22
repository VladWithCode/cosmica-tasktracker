import { Link } from "@tanstack/react-router";
import { AccessScreen } from "@/components/layout/AccessScreen";

const homeLink = (
    <Link
        className="inline-flex min-h-11 items-center font-semibold text-primary-text underline underline-offset-4"
        to="/tasks"
    >
        Volver a mis misiones
    </Link>
);

export function NotFoundScreen() {
    return (
        <AccessScreen footer={homeLink} subtitle="Esta dirección no existe" title="Zona desconocida">
            <p>El Sistema no encontró esta pantalla. Revisa la dirección.</p>
        </AccessScreen>
    );
}

export function CrashScreen() {
    return (
        <AccessScreen footer={homeLink} subtitle="Esta pantalla dejó de funcionar" title="Error">
            <p role="alert">Ocurrió un error inesperado. Recarga la página para continuar.</p>
        </AccessScreen>
    );
}
