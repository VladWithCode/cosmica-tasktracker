import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { KeyRound, Loader2, LogOut, PersonStanding, Trash2 } from "lucide-react";
import { LegalLinks } from "@/components/layout/LegalLinks";
import { AlliesWindow } from "@/components/profile/AlliesWindow";
import { DeleteAccountForm, PasswordForm, ProfileForm } from "@/components/profile/AccountForms";
import { BackupWindow } from "@/components/profile/BackupWindow";
import { MessagesWindow } from "@/components/profile/MessagesWindow";
import { Avatar } from "@/components/system/Avatar";
import { Chip } from "@/components/system/Chip";
import { Facts } from "@/components/system/Facts";
import { SystemDialog } from "@/components/system/SystemDialog";
import { SystemError } from "@/components/system/SystemError";
import { SystemWindow } from "@/components/system/SystemWindow";
import { Button } from "@/components/ui/button";
import { daysOfRange, streakLabel } from "@/lib/stats";
import { NotificationSettings } from "@/notifications/notificationSettings";
import { useLogout } from "@/queries/auth";
import { getProfileOpts } from "@/queries/profile";
import { getTaskMetricsOpts } from "@/queries/tasks";
import type { UserProfile } from "@/types/profile";

const roleLabels: Record<string, string> = {
    admin: "Administrador",
    superadmin: "Superadministrador",
};

export function ProfilePage() {
    const { data: profile, error, isLoading, refetch } = useQuery(getProfileOpts);
    const logout = useLogout();

    return (
        <main className="mx-auto min-h-full max-w-3xl space-y-6 px-4 pb-28 pt-6 sm:px-6">
            {isLoading ? (
                <div
                    aria-label="Cargando datos del Sistema"
                    className="h-56 animate-pulse rounded-sm border border-primary/25 bg-card"
                    role="status"
                />
            ) : null}
            {error ? <SystemError message={error.message} onRetry={() => void refetch()} /> : null}
            {profile ? <PlayerWindow profile={profile} /> : null}
            <MessagesWindow />
            <AlliesWindow />
            <NotificationSettings />
            <BackupWindow />
            {profile ? <AccountWindow profile={profile} /> : null}
            {profile?.role === "superadmin" ? (
                <Button asChild className="w-full" size="touch" variant="outline">
                    <Link to="/admin/characters">
                        <PersonStanding aria-hidden />
                        Asignar personajes
                    </Link>
                </Button>
            ) : null}
            <Button
                className="w-full"
                disabled={logout.isPending}
                onClick={() => logout.mutate()}
                size="touch"
                type="button"
                variant="destructive"
            >
                {logout.isPending ? (
                    <Loader2 aria-hidden className="animate-spin" />
                ) : (
                    <LogOut aria-hidden />
                )}
                Desconectar
            </Button>
            <LegalLinks />
        </main>
    );
}

function PlayerWindow({ profile }: { profile: UserProfile }) {
    const { data: metrics } = useQuery(getTaskMetricsOpts(daysOfRange("7-dias")));
    const role = roleLabels[profile.role];

    return (
        <SystemWindow glow="md" subtitle="Perfil y ajustes" title="Jugador">
            <div className="space-y-4">
                <div className="flex items-center gap-4">
                    <Avatar className="size-16 text-xl" name={profile.fullname || profile.username} />
                    <div className="min-w-0">
                        <p className="break-words text-xl font-bold text-foreground">
                            {profile.fullname}
                        </p>
                        <p className="truncate text-sm text-muted-foreground">@{profile.username}</p>
                        {role ? <Chip>{role}</Chip> : null}
                    </div>
                </div>
                <Facts
                    facts={[
                        ["Racha", metrics ? streakLabel(metrics.current_streak) : "—"],
                        ["7 días", metrics ? `${Math.round(metrics.percentage)}%` : "—"],
                        [
                            "Completadas",
                            metrics ? `${metrics.completed} de ${metrics.total}` : "—",
                        ],
                    ]}
                />
            </div>
        </SystemWindow>
    );
}

function AccountWindow({ profile }: { profile: UserProfile }) {
    const [isChangingPassword, setIsChangingPassword] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);

    return (
        <SystemWindow glow="none" subtitle="Nombre, correo y contraseña" title="Datos del jugador">
            <ProfileForm profile={profile} />
            <Button
                className="mt-3 w-full"
                onClick={() => setIsChangingPassword(true)}
                size="touch"
                type="button"
                variant="outline"
            >
                <KeyRound aria-hidden />
                Cambiar contraseña
            </Button>
            <Button
                className="mt-3 w-full"
                onClick={() => setIsDeleting(true)}
                size="touch"
                type="button"
                variant="outline-destructive"
            >
                <Trash2 aria-hidden />
                Eliminar cuenta
            </Button>
            <SystemDialog
                description="Escribe la actual y elige una nueva."
                onOpenChange={setIsChangingPassword}
                open={isChangingPassword}
                title="Cambiar contraseña"
            >
                <PasswordForm onDone={() => setIsChangingPassword(false)} />
            </SystemDialog>
            <SystemDialog
                description="Es definitivo: no se puede deshacer."
                onOpenChange={setIsDeleting}
                open={isDeleting}
                title="Eliminar cuenta"
                variant="alert"
            >
                <DeleteAccountForm />
            </SystemDialog>
        </SystemWindow>
    );
}
