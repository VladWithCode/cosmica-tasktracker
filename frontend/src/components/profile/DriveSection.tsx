import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CloudUpload, History, Link2, Loader2, Unlink } from "lucide-react";
import type { ReviewedBackup } from "@/components/profile/RestoreDialog";
import { Chip } from "@/components/system/Chip";
import { ConfirmDialog } from "@/components/system/ConfirmDialog";
import { FormSection, SwitchField } from "@/components/system/Field";
import { FormError } from "@/components/system/FormError";
import { SystemDialog } from "@/components/system/SystemDialog";
import { Button } from "@/components/ui/button";
import { APP_TIME_ZONE } from "@/lib/date";
import { usePreviewBackup } from "@/queries/backup";
import {
    getDriveBackupsOpts,
    getDriveStatusOpts,
    useCreateDriveBackup,
    useDisconnectDrive,
    useSetAutoBackup,
    useStartDriveSignIn,
} from "@/queries/drive";
import type { DriveStatus } from "@/types/backup";

const problemText: Record<NonNullable<DriveStatus["problem"]>, string> = {
    drive_full:
        "Tu Google Drive no tiene espacio, así que el respaldo automático no se pudo guardar. Libera un poco; se intentará de nuevo.",
    unavailable:
        "Google Drive no responde desde hace varias horas, así que el respaldo automático está pendiente. Se seguirá intentando.",
};

interface DriveSectionProps {
    onReview: (reviewed: ReviewedBackup) => void;
}

/** Hidden when the server has no Google credentials. */
export function DriveSection({ onReview }: DriveSectionProps) {
    const { data: status, error, refetch } = useQuery(getDriveStatusOpts);

    if (error) {
        return (
            <FormSection title="Google Drive">
                <FormError message={error.message} />
                <Button onClick={() => void refetch()} size="touch" type="button" variant="outline">
                    Reintentar
                </Button>
            </FormSection>
        );
    }
    if (!status?.configured) {
        return null;
    }
    return (
        <FormSection title="Google Drive">
            {status.connected ? (
                <ConnectedDrive onReview={onReview} status={status} />
            ) : (
                <>
                    <p className="text-sm text-foreground">
                        Guarda tus respaldos en tu Google Drive. Cosmica solo puede ver los archivos
                        que crea ahí.
                    </p>
                    <SignInButton label="Conectar Google Drive" />
                </>
            )}
        </FormSection>
    );
}

function SignInButton({ label }: { label: string }) {
    const signIn = useStartDriveSignIn();
    // The page is about to be left, so the button stays busy after a success.
    const isBusy = signIn.isPending || signIn.isSuccess;

    return (
        <Button disabled={isBusy} onClick={() => signIn.mutate()} size="touch" type="button">
            {isBusy ? <Loader2 aria-hidden className="animate-spin" /> : <Link2 aria-hidden />}
            {label}
        </Button>
    );
}

function ConnectedDrive({ status, onReview }: DriveSectionProps & { status: DriveStatus }) {
    const [isListing, setIsListing] = useState(false);
    const [isDisconnecting, setIsDisconnecting] = useState(false);
    const createBackup = useCreateDriveBackup();
    const disconnect = useDisconnectDrive();

    return (
        <>
            <div className="text-sm">
                <p className="break-words text-foreground">
                    {status.email ? `Conectado como ${status.email}` : "Conectado"}
                </p>
                <p className="text-muted-foreground">
                    {status.last_backup_at
                        ? `Último respaldo: ${formatMoment(status.last_backup_at)}`
                        : "Aún no hay respaldos de esta cuenta"}
                </p>
            </div>
            {status.needs_reconnect ? (
                <FormError message="Se perdió el acceso a tu Google Drive. Vuelve a conectarlo para seguir guardando respaldos." />
            ) : null}
            {status.problem && !status.needs_reconnect ? (
                <FormError message={problemText[status.problem]} />
            ) : null}
            {status.needs_reconnect ? null : <AutoBackupSwitch status={status} />}
            <div className="flex flex-wrap gap-2">
                {status.needs_reconnect ? (
                    <SignInButton label="Reconectar" />
                ) : (
                    <>
                        <Button
                            disabled={createBackup.isPending}
                            onClick={() => createBackup.mutate()}
                            size="touch"
                            type="button"
                        >
                            {createBackup.isPending ? (
                                <Loader2 aria-hidden className="animate-spin" />
                            ) : (
                                <CloudUpload aria-hidden />
                            )}
                            Respaldar ahora
                        </Button>
                        <Button
                            onClick={() => setIsListing(true)}
                            size="touch"
                            type="button"
                            variant="outline"
                        >
                            <History aria-hidden />
                            Ver respaldos
                        </Button>
                    </>
                )}
                <Button
                    onClick={() => setIsDisconnecting(true)}
                    size="touch"
                    type="button"
                    variant="outline"
                >
                    <Unlink aria-hidden />
                    Desconectar
                </Button>
            </div>
            <SystemDialog
                description="Elige cuál quieres restaurar. Se guardan los 8 más recientes."
                onOpenChange={setIsListing}
                open={isListing}
                title="Respaldos en Drive"
            >
                <DriveBackupList
                    onReview={(reviewed) => {
                        setIsListing(false);
                        onReview(reviewed);
                    }}
                />
            </SystemDialog>
            <ConfirmDialog
                confirmLabel="Desconectar"
                description="Los respaldos que ya guardaste siguen en tu Google Drive."
                onConfirm={() =>
                    disconnect.mutate(undefined, { onSuccess: () => setIsDisconnecting(false) })
                }
                onOpenChange={setIsDisconnecting}
                open={isDisconnecting}
                pending={disconnect.isPending}
                title="Desconectar Google Drive"
                variant="alert"
            />
        </>
    );
}

function AutoBackupSwitch({ status }: { status: DriveStatus }) {
    const setAutoBackup = useSetAutoBackup();
    const isOn = setAutoBackup.isPending ? setAutoBackup.variables : status.auto_backup;

    return (
        <SwitchField
            checked={isOn}
            hint={autoBackupHint(isOn, status.next_backup_at)}
            label="Respaldo automático"
            onChange={(enabled) => setAutoBackup.mutate(enabled)}
        />
    );
}

function autoBackupHint(isOn: boolean, nextBackupAt: string | null) {
    if (!isOn) {
        return "Guarda uno cada semana, aunque no abras la app.";
    }
    if (!nextBackupAt || new Date(nextBackupAt) <= new Date()) {
        return "Cada semana. El próximo se guarda en unos minutos.";
    }
    return `Cada semana. Próximo: ${formatMoment(nextBackupAt)}`;
}

function DriveBackupList({ onReview }: DriveSectionProps) {
    const { data: backups, error, isFetching } = useQuery({
        ...getDriveBackupsOpts,
        refetchOnMount: "always",
    });
    const preview = usePreviewBackup();
    const [openingId, setOpeningId] = useState("");

    if (error) {
        return <FormError message={error.message} />;
    }
    if (!backups) {
        return (
            <p className="text-sm text-muted-foreground" role="status">
                Buscando tus respaldos…
            </p>
        );
    }
    if (backups.length === 0) {
        return (
            <p className="text-sm text-muted-foreground">
                {isFetching ? "Buscando tus respaldos…" : "No hay respaldos en este Google Drive."}
            </p>
        );
    }
    return (
        <ul className="space-y-2">
            {backups.map((backup) => {
                const date = formatMoment(backup.created_at);
                const source = { driveId: backup.id };
                const isOpening = preview.isPending && openingId === backup.id;
                return (
                    <li
                        className="flex items-center gap-3 rounded-sm border border-primary/25 p-2"
                        key={backup.id}
                    >
                        <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold tabular-nums text-foreground">
                                {date}
                            </p>
                            {backup.from_this_account ? null : (
                                <Chip tone="muted">De otra cuenta</Chip>
                            )}
                        </div>
                        <Button
                            aria-label={`Restaurar el respaldo del ${date}`}
                            disabled={preview.isPending}
                            onClick={() => {
                                setOpeningId(backup.id);
                                preview.mutate(source, {
                                    onSuccess: (report) => onReview({ source, report }),
                                });
                            }}
                            size="touch"
                            type="button"
                            variant="outline"
                        >
                            {isOpening ? <Loader2 aria-hidden className="animate-spin" /> : null}
                            Restaurar
                        </Button>
                    </li>
                );
            })}
        </ul>
    );
}

function formatMoment(value: string) {
    return new Date(value).toLocaleString("es-MX", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: APP_TIME_ZONE,
    });
}
