import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { apiDownload, apiRequest } from "@/lib/api";
import { saveFile } from "@/lib/saveFile";
import { getDriveStatusOpts } from "@/queries/drive";
import type { BackupReport, BackupSource } from "@/types/backup";

export function useDownloadBackup() {
    return useMutation({
        mutationFn: () =>
            apiDownload("/api/v1/backup/export", { fallback: "No se pudo generar el respaldo." }),
        onSuccess: (file) => {
            saveFile(file);
            toast.success("Respaldo descargado.");
        },
        onError: (error) => toast.error(error.message),
    });
}

export function usePreviewBackup() {
    const onError = useBackupError();
    return useMutation({
        mutationFn: (source: BackupSource) =>
            sendBackup("preview", source, "No se pudo revisar el respaldo."),
        onError,
    });
}

export function useRestoreBackup() {
    const queryClient = useQueryClient();
    const onError = useBackupError();
    return useMutation({
        mutationFn: (source: BackupSource) =>
            sendBackup("restore", source, "No se pudo restaurar el respaldo."),
        onSuccess: () => {
            toast.success("Respaldo restaurado.");
            void queryClient.invalidateQueries();
        },
        onError,
    });
}

/** A failed read from Drive may mean that the access was lost, so its status is asked again. */
function useBackupError() {
    const queryClient = useQueryClient();
    return (error: Error, source: BackupSource) => {
        toast.error(error.message);
        if (!(source instanceof File)) {
            void queryClient.invalidateQueries({ queryKey: getDriveStatusOpts.queryKey });
        }
    };
}

async function sendBackup(
    action: "preview" | "restore",
    source: BackupSource,
    fallback: string,
): Promise<BackupReport> {
    const isFile = source instanceof File;
    const path = isFile
        ? `/api/v1/backup/${action}`
        : `/api/v1/backup/drive/backups/${encodeURIComponent(source.driveId)}/${action}`;
    const { exported_at, result } = await apiRequest<BackupReport>(path, {
        method: "POST",
        body: isFile ? source : undefined,
        fallback,
    });
    if (!exported_at || !result) {
        throw new Error(fallback);
    }
    return { exported_at, result };
}
