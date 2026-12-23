import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { toast } from "sonner";
import { apiRequest } from "@/lib/api";
import { sendPendingRemovals } from "@/lib/removeWithUndo";
import { useOwnerStore } from "@/stores/owner";
import { useTicketDraftStore } from "@/stores/ticketDraft";
import type { LoginInput, RegisterInput } from "@/types/auth";

/** Nothing of one player may stay on screen for the next one. */
function useChangeSession() {
    const queryClient = useQueryClient();
    const router = useRouter();

    return (to: "/tasks" | "/login") => {
        useOwnerStore.getState().setOwner(null);
        queryClient.clear();
        void router.navigate({ to });
    };
}

export function useLogin() {
    const changeSession = useChangeSession();
    return useMutation({
        mutationFn: (input: LoginInput) =>
            apiRequest("/api/v1/auth/login", {
                method: "POST",
                body: input,
                fallback: "No se pudo iniciar sesión.",
            }),
        onSuccess: () => changeSession("/tasks"),
    });
}

export function useRegister() {
    const changeSession = useChangeSession();
    return useMutation({
        mutationFn: (input: RegisterInput) =>
            apiRequest("/api/v1/auth/register", {
                method: "POST",
                body: input,
                fallback: "No se pudo crear la cuenta.",
            }),
        onSuccess: () => changeSession("/tasks"),
    });
}

export function useLogout() {
    const changeSession = useChangeSession();
    return useMutation({
        mutationFn: async () => {
            await sendPendingRemovals();
            await apiRequest("/api/v1/auth/logout", {
                method: "POST",
                fallback: "No se pudo cerrar la sesión.",
            });
        },
        onSuccess: () => {
            useTicketDraftStore.getState().setDraft(null);
            changeSession("/login");
        },
        onError: (error) => toast.error(error.message),
    });
}

export function useDeleteAccount() {
    const changeSession = useChangeSession();
    return useMutation({
        mutationFn: (password: string) =>
            apiRequest("/api/v1/profile", {
                method: "DELETE",
                body: { password },
                fallback: "No se pudo eliminar la cuenta.",
            }),
        onSuccess: () => {
            useTicketDraftStore.getState().setDraft(null);
            changeSession("/login");
            toast.success("Cuenta eliminada.");
        },
    });
}

export function useChangePassword() {
    return useMutation({
        mutationFn: (input: { current_password: string; new_password: string }) =>
            apiRequest("/api/v1/auth/password", {
                method: "PUT",
                body: input,
                fallback: "No se pudo actualizar la contraseña.",
            }),
        onSuccess: () => toast.success("Contraseña actualizada."),
    });
}
