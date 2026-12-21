import { useEffect, useState } from "react";
import { BellOff, BellRing, Send, Share } from "lucide-react";
import { toast } from "sonner";
import { SystemWindow } from "@/components/system/SystemWindow";
import { Button } from "@/components/ui/button";
import { needsHomeScreen, useNotifications } from "./notifications";

export function NotificationSettings() {
    return (
        <SystemWindow
            glow="none"
            subtitle="Avisos en este dispositivo, aunque la app esté cerrada"
            title="Notificaciones"
        >
            {needsHomeScreen() ? <HomeScreenGuide /> : <PushControls />}
        </SystemWindow>
    );
}

function HomeScreenGuide() {
    return (
        <div className="flex gap-3 text-sm text-foreground">
            <Share aria-hidden className="mt-0.5 size-5 shrink-0 text-primary-text" />
            <p>
                En iPhone y iPad los avisos solo funcionan con Cosmica en la pantalla de inicio. Toca
                Compartir, luego «Añadir a pantalla de inicio», y abre Cosmica desde ahí.
            </p>
        </div>
    );
}

function PushControls() {
    const {
        checkSubscription,
        isBusy,
        isSubscribed,
        isSupported,
        permission,
        sendTestNotification,
        subscribe,
        unsubscribe,
    } = useNotifications();
    const [isChecking, setIsChecking] = useState(true);

    useEffect(() => {
        checkSubscription()
            .catch((error: unknown) => toast.error(toErrorMessage(error)))
            .finally(() => setIsChecking(false));
    }, [checkSubscription]);

    const run = async (action: () => Promise<string>) => {
        try {
            toast.success(await action());
        } catch (error) {
            toast.error(toErrorMessage(error));
        }
    };
    const enable = () =>
        run(async () => {
            await subscribe();
            return "Notificaciones activadas.";
        });
    const disable = () =>
        run(async () => {
            await unsubscribe();
            return "Notificaciones desactivadas.";
        });
    const test = () =>
        run(async () =>
            (await sendTestNotification()) > 0
                ? "Notificación de prueba enviada."
                : "No hay dispositivos activos para probar.",
        );

    const isBlocked = !isSupported || permission === "denied";

    return (
        <div className="space-y-4">
            <p aria-live="polite" className="text-sm text-foreground">
                {isChecking ? "Revisando este dispositivo…" : statusText({ isSubscribed, isSupported, permission })}
            </p>
            {!isChecking && !isBlocked ? (
                <div className="flex flex-wrap gap-2">
                    {isSubscribed ? (
                        <>
                            <Button
                                disabled={isBusy}
                                onClick={() => void test()}
                                size="touch"
                                type="button"
                            >
                                <Send aria-hidden />
                                Enviar prueba
                            </Button>
                            <Button
                                disabled={isBusy}
                                onClick={() => void disable()}
                                size="touch"
                                type="button"
                                variant="outline"
                            >
                                <BellOff aria-hidden />
                                Desactivar
                            </Button>
                        </>
                    ) : (
                        <Button
                            disabled={isBusy}
                            onClick={() => void enable()}
                            size="touch"
                            type="button"
                        >
                            <BellRing aria-hidden />
                            Activar notificaciones
                        </Button>
                    )}
                </div>
            ) : null}
        </div>
    );
}

function statusText({
    isSubscribed,
    isSupported,
    permission,
}: {
    isSubscribed: boolean;
    isSupported: boolean;
    permission: NotificationPermission | "unsupported";
}) {
    if (!isSupported) {
        return "Este navegador no admite notificaciones.";
    }
    if (permission === "denied") {
        return "El navegador las bloqueó. Permítelas en la configuración de este sitio y vuelve aquí.";
    }
    return isSubscribed
        ? "Activas en este dispositivo."
        : "Recibe avisos de misiones próximas, de agua y de tus aliados.";
}

function toErrorMessage(error: unknown) {
    return error instanceof Error ? error.message : "Error inesperado de notificaciones.";
}
