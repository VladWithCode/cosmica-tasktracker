import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { apiRequest } from "@/lib/api";
import type { UpdateProfilePayload, UserProfile } from "@/types/profile";

export const getProfileOpts = queryOptions({
    queryKey: ["profile"] as const,
    queryFn: async () => {
        const data = await apiRequest<{ profile: UserProfile }>("/api/v1/profile", {
            fallback: "No se pudo cargar el perfil.",
        });
        if (!data.profile) {
            throw new Error("La respuesta no incluyó el perfil.");
        }
        return data.profile;
    },
});

export function useUpdateProfile() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (input: UpdateProfilePayload) =>
            apiRequest("/api/v1/profile", {
                method: "PUT",
                body: input,
                fallback: "No se pudo actualizar el perfil.",
            }),
        onSuccess: () => {
            toast.success("Datos actualizados.");
            return queryClient.invalidateQueries({ queryKey: getProfileOpts.queryKey });
        },
    });
}
