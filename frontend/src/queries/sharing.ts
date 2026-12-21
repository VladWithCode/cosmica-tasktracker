import {
    keepPreviousData,
    mutationOptions,
    queryOptions,
    useMutation,
    useQueryClient,
} from "@tanstack/react-query";
import { toast } from "sonner";
import { apiRequest } from "@/lib/api";
import { removeWithUndo } from "@/lib/removeWithUndo";
import type {
    CreateSharingGrantInput,
    SharingAccessLevel,
    SharingGrant,
    SharingUser,
} from "@/types/sharing";
import { queryClient } from "./queryClient";

export const sharingQueryKey = ["sharing"] as const;

const grantsQueryKey = [...sharingQueryKey, "grants"] as const;

export const getSharingGrantsOpts = queryOptions({
    queryKey: grantsQueryKey,
    queryFn: () =>
        requestGrants("/api/v1/sharing/grants", "No se pudieron cargar tus aliados."),
});

export const getSharedWithMeOpts = queryOptions({
    queryKey: [...sharingQueryKey, "shared-with-me"] as const,
    queryFn: () =>
        requestGrants(
            "/api/v1/sharing/shared-with-me",
            "No se pudieron cargar los accesos compartidos.",
        ),
    staleTime: 30_000,
});

export function searchSharingUsersOpts(query: string) {
    const trimmed = query.trim();
    return queryOptions({
        enabled: trimmed.length >= 2,
        queryKey: [...sharingQueryKey, "users", trimmed] as const,
        queryFn: async () => {
            const data = await apiRequest<{ users: SharingUser[] }>(
                "/api/v1/sharing/users/search",
                { query: { q: trimmed }, fallback: "No se pudo buscar." },
            );
            return data.users ?? [];
        },
        placeholderData: keepPreviousData,
        staleTime: 30_000,
    });
}

export function useCreateGrant() {
    const client = useQueryClient();
    return useMutation({
        mutationFn: (input: CreateSharingGrantInput) =>
            apiRequest("/api/v1/sharing/grants", {
                method: "POST",
                body: input,
                fallback: "No se pudo compartir el acceso.",
            }),
        onSuccess: () => client.invalidateQueries({ queryKey: grantsQueryKey }),
    });
}

export function useUpdateGrant() {
    const client = useQueryClient();
    return useMutation({
        mutationFn: ({ id, level }: { id: string; level: SharingAccessLevel }) =>
            apiRequest(`/api/v1/sharing/grants/${id}`, {
                method: "PUT",
                body: { access_level: level },
                fallback: "No se pudo cambiar el acceso.",
            }),
        onSuccess: () => toast.success("Acceso actualizado."),
        onError: (error) => toast.error(error.message),
        onSettled: () => client.invalidateQueries({ queryKey: grantsQueryKey }),
    });
}

export function revokeGrantWithUndo(grant: SharingGrant) {
    removeWithUndo({
        id: grant.id,
        message: `Acceso retirado a ${granteeName(grant)}.`,
        errorMessage: "No se pudo retirar el acceso.",
        send: async () => {
            await apiRequest(`/api/v1/sharing/grants/${grant.id}`, {
                method: "DELETE",
                fallback: "No se pudo retirar el acceso.",
            });
            void queryClient.invalidateQueries({ queryKey: grantsQueryKey });
        },
    });
}

export const pingTaskOpts = mutationOptions({
    mutationFn: ({ message, taskId }: { message?: string; taskId: string }) =>
        apiRequest(`/api/v1/tasks/${taskId}/ping`, {
            method: "POST",
            body: { message: message?.trim() ?? "" },
            fallback: "No se pudo enviar el recordatorio.",
        }),
});

export function granteeName(grant: SharingGrant): string {
    return grant.grantee_fullname || grant.grantee_username || "Aliado";
}

async function requestGrants(path: string, fallback: string): Promise<SharingGrant[]> {
    const data = await apiRequest<{ grants: SharingGrant[] }>(path, { fallback });
    return data.grants ?? [];
}
