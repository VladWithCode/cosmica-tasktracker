import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { apiRequest } from "@/lib/api";
import { todayDateString } from "@/lib/date";
import { toScheduleInput, toTaskBody, type TaskFormValues } from "@/lib/schemas/taskForm";
import { schedulesQueryKey } from "@/queries/schedules";
import { TasksQueryKeys } from "@/queries/tasks";
import { createSchedule } from "@/services/schedules";
import { useOwnerStore } from "@/stores/owner";

/** Creates a one-day task or a routine, then opens the day where it shows. */
export function useCreateTask() {
    const queryClient = useQueryClient();
    const navigate = useNavigate();
    const setOwner = useOwnerStore((state) => state.setOwner);

    return useMutation({
        mutationFn: async (values: TaskFormValues) => {
            if (values.kind === "routine") {
                await createSchedule(toScheduleInput(values));
                return;
            }
            await apiRequest("/api/v1/tasks", {
                method: "POST",
                body: toTaskBody(values),
                fallback: "No se pudo crear la misión.",
            });
        },
        onSuccess: (_result, values) => {
            void queryClient.invalidateQueries({ queryKey: TasksQueryKeys.all() });
            void queryClient.invalidateQueries({ queryKey: schedulesQueryKey });
            setOwner(values.ownerId || null);
            toast.success(values.kind === "routine" ? "Habilidad creada." : "Misión aceptada.");
            void navigate(
                values.date === todayDateString()
                    ? { to: "/tasks" }
                    : { to: "/agenda", search: { date: values.date } },
            );
        },
    });
}
