import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { apiRequest } from "@/lib/api";
import type { DriveBackup, DriveStatus } from "@/types/backup";

const drivePath = "/api/v1/backup/drive";
const driveKey = ["drive"] as const;

export const getDriveStatusOpts = queryOptions({
    queryKey: [...driveKey, "status"] as const,
    queryFn: async () => {
        const fallback = "No se pudo revisar Google Drive.";
        const { drive } = await apiRequest<{ drive: DriveStatus }>(drivePath, { fallback });
        if (!drive) {
            throw new Error(fallback);
        }
        return drive;
    },
});

export const getDriveBackupsOpts = queryOptions({
    queryKey: [...driveKey, "backups"] as const,
    queryFn: async () => {
        const { backups } = await apiRequest<{ backups: DriveBackup[] }>(`${drivePath}/backups`, {
            fallback: "No se pudieron cargar los respaldos.",
        });
        return backups ?? [];
    },
    retry: false,
});

/** Opens Google's sign-in, which returns to `/profile/drive`. */
export function useStartDriveSignIn() {
    return useMutation({
        mutationFn: async () => {
            const fallback = "No se pudo abrir Google.";
            const { url } = await apiRequest<{ url: string }>(`${drivePath}/sign-in`, {
                method: "POST",
                fallback,
            });
            if (!url) {
                throw new Error(fallback);
            }
            window.location.assign(url);
        },
        onError: (error) => toast.error(error.message),
    });
}

export function useConnectDrive() {
    return useDriveMutation({
        mutationFn: (input: { code: string; state: string }) =>
            apiRequest(`${drivePath}/connect`, {
                method: "POST",
                body: input,
                fallback: "No se pudo conectar Google Drive.",
            }),
        success: "Google Drive conectado.",
    });
}

export function useDisconnectDrive() {
    return useDriveMutation({
        mutationFn: () =>
            apiRequest(drivePath, {
                method: "DELETE",
                fallback: "No se pudo desconectar Google Drive.",
            }),
        success: "Google Drive desconectado. Tus respaldos siguen ahí.",
    });
}

export function useSetAutoBackup() {
    return useDriveMutation({
        mutationFn: (enabled: boolean) =>
            apiRequest(`${drivePath}/settings`, {
                method: "PUT",
                body: { auto_backup: enabled },
                fallback: "No se pudo cambiar el respaldo automático.",
            }),
    });
}

export function useCreateDriveBackup() {
    return useDriveMutation({
        mutationFn: () =>
            apiRequest(`${drivePath}/backups`, {
                method: "POST",
                fallback: "No se pudo guardar el respaldo.",
            }),
        success: "Respaldo guardado en Google Drive.",
    });
}

/** Any outcome can change the status: a failure may mean that the access was lost. */
function useDriveMutation<TInput = void>({
    mutationFn,
    success,
}: {
    mutationFn: (input: TInput) => Promise<unknown>;
    success?: string;
}) {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn,
        onSuccess: () => {
            if (success) {
                toast.success(success);
            }
        },
        onError: (error) => toast.error(error.message),
        onSettled: () => queryClient.invalidateQueries({ queryKey: driveKey }),
    });
}
