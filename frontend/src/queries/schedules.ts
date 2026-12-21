import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { apiRequest } from "@/lib/api";
import type { CreateScheduleInput, Schedule, ScheduleHistory } from "@/types/schedule";

export const schedulesQueryKey = ["schedules"] as const;

export function getSchedulesOpts(ownerId: string | null) {
    return queryOptions({
        queryKey: [...schedulesQueryKey, "list", ownerId ?? "me"] as const,
        queryFn: async () => {
            const data = await apiRequest<{ schedules: Schedule[] }>("/api/v1/schedules", {
                query: { owner_user_id: ownerId },
                fallback: "No se pudieron cargar las habilidades.",
            });
            return data.schedules ?? [];
        },
        staleTime: 30_000,
    });
}

export function getScheduleOpts(id: string) {
    return queryOptions({
        queryKey: [...schedulesQueryKey, "detail", id] as const,
        queryFn: () => requestSchedule(id, { fallback: "No se pudo cargar la habilidad." }),
        staleTime: 30_000,
    });
}

export function getScheduleHistoryOpts(id: string, range: { from: string; to: string }) {
    return queryOptions({
        queryKey: [...schedulesQueryKey, "history", id, range.from, range.to] as const,
        queryFn: async () => {
            const data = await apiRequest<{ history: ScheduleHistory }>(
                `/api/v1/schedules/${id}/history`,
                { query: range, fallback: "No se pudo cargar el historial." },
            );
            if (!data.history) {
                throw new Error("La respuesta no incluyó el historial.");
            }
            return data.history;
        },
        staleTime: 60_000,
    });
}

async function requestSchedule(
    path: string,
    options: Parameters<typeof apiRequest>[1],
): Promise<Schedule> {
    const data = await apiRequest<{ schedule: Schedule }>(`/api/v1/schedules/${path}`, options);
    if (!data.schedule) {
        throw new Error("La respuesta no incluyó la habilidad.");
    }
    return data.schedule;
}

export async function createSchedule(input: CreateScheduleInput): Promise<void> {
    await apiRequest("/api/v1/schedules", {
        method: "POST",
        body: input,
        fallback: "No se pudo crear la habilidad.",
    });
}

/** A routine creates the tasks of each day, so both change together. */
function useInvalidateSchedules() {
    const queryClient = useQueryClient();
    return () => {
        void queryClient.invalidateQueries({ queryKey: schedulesQueryKey });
        void queryClient.invalidateQueries({ queryKey: ["tasks"] });
    };
}

export function useUpdateSchedule(id: string) {
    const invalidate = useInvalidateSchedules();

    return useMutation({
        mutationFn: (input: CreateScheduleInput) =>
            requestSchedule(id, {
                method: "PUT",
                body: input,
                fallback: "No se pudo guardar la habilidad.",
            }),
        onSuccess: () => {
            invalidate();
            toast.success("Habilidad actualizada.");
        },
    });
}

export function useSetSchedulePaused(id: string) {
    const invalidate = useInvalidateSchedules();

    return useMutation({
        mutationFn: (paused: boolean) =>
            requestSchedule(`${id}/${paused ? "pause" : "resume"}`, {
                method: "POST",
                fallback: "No se pudo cambiar la habilidad.",
            }),
        onSuccess: (_schedule, paused) => {
            invalidate();
            toast.success(paused ? "Habilidad en pausa." : "Habilidad reanudada.");
        },
        onError: (error) => toast.error(error.message),
    });
}

export function useCancelSchedule(id: string) {
    const invalidate = useInvalidateSchedules();

    return useMutation({
        mutationFn: () =>
            apiRequest(`/api/v1/schedules/${id}`, {
                method: "DELETE",
                fallback: "No se pudo cancelar la habilidad.",
            }),
        onSuccess: () => {
            invalidate();
            toast.success("Habilidad cancelada.");
        },
        onError: (error) => toast.error(error.message),
    });
}
