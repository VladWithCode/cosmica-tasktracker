import { activityQueryKey } from "@/queries/activity";
import { queryClient } from "@/queries/queryClient";
import { sharingQueryKey } from "@/queries/sharing";
import { TasksQueryKeys } from "@/queries/tasks";

/** Sent by the service worker to the open windows. */
export type WorkerMessage = { type: "push-received" | "task-completed" };

/** Keeps open screens in step with pushes and with tasks completed from a notification. */
export function listenToWorker() {
    if (!("serviceWorker" in navigator)) {
        return;
    }
    navigator.serviceWorker.addEventListener("message", ({ data }: MessageEvent<Partial<WorkerMessage> | null>) => {
        if (data?.type !== "push-received" && data?.type !== "task-completed") {
            return;
        }
        void queryClient.invalidateQueries({ queryKey: TasksQueryKeys.all() });
        void queryClient.invalidateQueries({ queryKey: activityQueryKey });
        if (data.type === "push-received") {
            void queryClient.invalidateQueries({ queryKey: sharingQueryKey });
        }
    });
}
