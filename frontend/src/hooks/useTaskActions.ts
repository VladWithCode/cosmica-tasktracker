import { toast } from "sonner";
import { statusForCount } from "@/lib/tasks";
import { useUpdateTask } from "@/queries/tasks";
import type { TaskFeedItem, TaskStatus, UpdateTaskInput } from "@/types/task";

type ActionableTask = Pick<
    TaskFeedItem,
    "id" | "status_level" | "current_count" | "target_count"
>;

/** One-tap actions on a task. Failed updates report themselves in `useUpdateTask`. */
export function useTaskActions(task: ActionableTask) {
    const { mutateAsync } = useUpdateTask(task.id);
    const target = task.target_count || null;

    // Completing or dismissing moves the card to another group and unmounts it,
    // which would drop callbacks passed to `mutate`. The promise still resolves.
    const update = (changes: UpdateTaskInput, onSaved?: () => void) => {
        mutateAsync(changes).then(onSaved, () => undefined);
    };

    const undo = (changes: UpdateTaskInput) => ({
        action: { label: "Deshacer", onClick: () => update(changes) },
    });

    const complete = () => {
        if (target === null || task.current_count >= target) {
            update({ status: "completed" }, () => toast.success("Misión completada."));
            return;
        }
        const previous = { status: task.status_level, currentCount: task.current_count };
        update({ status: "completed", currentCount: target }, () =>
            toast.success("Misión completada.", undo(previous)),
        );
    };

    const setStatus = (status: TaskStatus) => {
        if (status === "completed") {
            complete();
        } else {
            update({ status });
        }
    };

    const setCount = (count: number) => {
        const nextCount = Math.max(0, target === null ? count : Math.min(count, target));
        const nextStatus = statusForCount(nextCount, target, task.status_level);
        const completes = nextStatus === "completed" && task.status_level !== "completed";
        update(
            {
                currentCount: nextCount,
                ...(nextStatus !== task.status_level && { status: nextStatus }),
            },
            completes ? () => toast.success("Objetivo cumplido.") : undefined,
        );
    };

    const dismiss = () => {
        const previous = { status: task.status_level };
        update({ status: "dismissed" }, () =>
            toast.success("Misión descartada por hoy.", undo(previous)),
        );
    };

    return {
        dismiss,
        setCount,
        setStatus,
        toggle: () => setStatus(task.status_level === "completed" ? "pending" : "completed"),
    };
}
