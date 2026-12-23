import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { apiDownload, apiRequest } from "@/lib/api";
import { saveFile } from "@/lib/saveFile";
import type { BackupReport } from "@/types/backup";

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
    return useMutation({
        mutationFn: (file: File) =>
            sendBackup("/api/v1/backup/preview", file, "No se pudo revisar el respaldo."),
        onError: (error) => toast.error(error.message),
    });
}

export function useRestoreBackup() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (file: File) =>
            sendBackup("/api/v1/backup/restore", file, "No se pudo restaurar el respaldo."),
        onSuccess: () => {
            toast.success("Respaldo restaurado.");
            void queryClient.invalidateQueries();
        },
        onError: (error) => toast.error(error.message),
    });
}

async function sendBackup(path: string, file: File, fallback: string): Promise<BackupReport> {
    const { exported_at, result } = await apiRequest<BackupReport>(path, {
        method: "POST",
        body: file,
        fallback,
    });
    if (!exported_at || !result) {
        throw new Error(fallback);
    }
    return { exported_at, result };
}
