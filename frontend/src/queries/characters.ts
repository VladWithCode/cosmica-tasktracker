import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { apiRequest } from "@/lib/api";
import type { CharacterAccount } from "@/types/character";

const path = "/api/v1/admin/characters";

export const getCharacterAccountsOpts = queryOptions({
    queryKey: ["character-accounts"] as const,
    queryFn: async () => {
        const data = await apiRequest<{ accounts: CharacterAccount[] }>(path, {
            fallback: "No se pudieron cargar las cuentas.",
        });
        return data.accounts ?? [];
    },
});

export function useAssignModel() {
    const client = useQueryClient();
    return useMutation({
        mutationFn: ({ account, file }: { account: CharacterAccount; file: File }) => {
            const body = new FormData();
            body.set("model", file);
            return apiRequest(`${path}/${account.id}`, {
                method: "PUT",
                body,
                fallback: "No se pudo asignar el modelo.",
            });
        },
        onSuccess: (_, { account }) => {
            toast.success(`Modelo asignado a ${accountName(account)}.`);
            return client.invalidateQueries({ queryKey: getCharacterAccountsOpts.queryKey });
        },
    });
}

export function useRemoveModel() {
    const client = useQueryClient();
    return useMutation({
        mutationFn: (account: CharacterAccount) =>
            apiRequest(`${path}/${account.id}`, {
                method: "DELETE",
                fallback: "No se pudo quitar el modelo.",
            }),
        onSuccess: (_, account) =>
            toast.success(`${accountName(account)} vuelve a tener el personaje estándar.`),
        onError: (error) => toast.error(error.message),
        onSettled: () => client.invalidateQueries({ queryKey: getCharacterAccountsOpts.queryKey }),
    });
}

export function accountName(account: CharacterAccount) {
    return account.fullname || account.username;
}
