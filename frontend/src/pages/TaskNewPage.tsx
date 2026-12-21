import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { SystemWindow } from "@/components/system/SystemWindow";
import { TaskForm } from "@/components/tasks/TaskForm";
import { useCreateTask } from "@/hooks/useCreateTask";
import { todayDateString } from "@/lib/date";
import { defaultTaskFormValues, waterPreset, waterTargets } from "@/lib/schemas/taskForm";
import { accessForOwner, ownerName } from "@/queries/owner";
import { getSharedWithMeOpts } from "@/queries/sharing";
import { useOwnerStore } from "@/stores/owner";

interface TaskNewPageProps {
    date: string | undefined;
    type: "habilidad" | "agua" | undefined;
}

export function TaskNewPage({ date, type }: TaskNewPageProps) {
    const navigate = useNavigate();
    const createTask = useCreateTask();
    const viewedOwnerId = useOwnerStore((state) => state.ownerId);
    const { data: grants = [], isPending } = useQuery(getSharedWithMeOpts);
    const viewed = accessForOwner(viewedOwnerId, grants);

    return (
        <main className="mx-auto min-h-full max-w-3xl px-4 pb-36 pt-6 sm:px-6">
            <SystemWindow glow="md" subtitle="Acepta una misión o entrena una habilidad" title="Nueva misión">
                {isPending ? (
                    <div aria-label="Cargando datos del Sistema" className="space-y-4" role="status">
                        <div className="h-16 animate-pulse rounded-sm bg-muted" />
                        <div className="h-16 animate-pulse rounded-sm bg-muted" />
                        <div className="h-40 animate-pulse rounded-sm bg-muted" />
                    </div>
                ) : (
                    <TaskForm
                        defaultValues={{
                            ...defaultTaskFormValues(
                                date ?? todayDateString(),
                                viewed.canCreate ? viewed.ownerId : null,
                            ),
                            ...(type && { kind: "routine" }),
                            ...(type === "agua" && {
                                ...waterPreset,
                                goal: "water",
                                targetCount: waterTargets.vasos,
                            }),
                        }}
                        error={createTask.error?.message}
                        onCancel={() => void navigate({ to: "/tasks" })}
                        onSubmit={(values) => createTask.mutate(values)}
                        owners={grants
                            .filter((grant) => grant.can_create)
                            .map((grant) => ({ id: grant.owner_user_id, name: ownerName(grant) }))}
                        pending={createTask.isPending}
                        submitLabel="Aceptar misión"
                    />
                )}
            </SystemWindow>
        </main>
    );
}
