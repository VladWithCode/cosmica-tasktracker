import { hashKey, queryOptions, useMutation, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { apiRequest } from "@/lib/api";
import { parseDateString, toClock } from "@/lib/date";
import type { TTask } from "@/lib/schemas/task";
import { schedulesQueryKey } from "@/queries/schedules";
import type {
    TaskFeedItem,
    TaskHistoryRange,
    TaskMetricsRange,
    TaskStatsRangeInput,
    UpdateTaskInput,
} from "@/types/task";

interface TaskData {
    task: Partial<TTask>;
}

interface TasksData {
    date?: string;
    tasks: RawTaskResponse[];
}

type RawTaskResponse = Partial<TTask> &
    Partial<TaskFeedItem> & {
        can_apply_to_schedule?: boolean;
        can_edit?: boolean;
    };

/** Day lists, for today or any other day. All of them live under `listing()`. */
export interface TaskList {
    feedItems: TaskFeedItem[];
}

interface TaskDetail {
    task: TTask;
}

const SELF = "me";

export const TasksQueryKeys = {
    all: () => ["tasks"] as const,
    everyTask: () => [...TasksQueryKeys.all(), "every"] as const,

    listing: () => [...TasksQueryKeys.all(), "listing"] as const,
    today: (ownerId: string | null = null) =>
        [...TasksQueryKeys.listing(), "today", ownerId ?? SELF] as const,
    byDate: (date: string, ownerId: string | null = null) =>
        [...TasksQueryKeys.listing(), "day", ownerId ?? SELF, date] as const,

    detail: () => [...TasksQueryKeys.all(), "detail"] as const,
    byId: (id: string) => [...TasksQueryKeys.detail(), id] as const,

    history: () => [...TasksQueryKeys.all(), "history"] as const,
    historyRange: (range: TaskStatsRangeInput, ownerId: string | null = null) =>
        [...TasksQueryKeys.history(), ownerId ?? SELF, range.from, range.to] as const,

    metrics: () => [...TasksQueryKeys.all(), "metrics"] as const,
    metricsRange: (range: TaskStatsRangeInput, ownerId: string | null = null) =>
        [...TasksQueryKeys.metrics(), ownerId ?? SELF, range.from, range.to] as const,

    updates: () => [...TasksQueryKeys.all(), "update"] as const,
    updateOf: (id: string) => [...TasksQueryKeys.updates(), id] as const,
} as const;

export const getTasksOpts = queryOptions({
    queryKey: TasksQueryKeys.everyTask(),
    queryFn: getTasks,
});

export function getTodayTasksOpts(ownerId: string | null = null) {
    return queryOptions({
        queryKey: TasksQueryKeys.today(ownerId),
        queryFn: () => getTaskList("/api/v1/tasks/today", { owner_user_id: ownerId }),
        staleTime: 60 * 1000,
    });
}

export function getDayTasksOpts(date: string, ownerId: string | null = null) {
    return queryOptions({
        queryKey: TasksQueryKeys.byDate(date, ownerId),
        queryFn: () => getTaskList("/api/v1/tasks/day", { date, owner_user_id: ownerId }),
        staleTime: 60 * 1000,
        enabled: date.length > 0,
    });
}

export function getTaskHistoryOpts(range: TaskStatsRangeInput, ownerId: string | null = null) {
    return queryOptions({
        queryKey: TasksQueryKeys.historyRange(range, ownerId),
        queryFn: () => getTaskHistory(range, ownerId),
        staleTime: 60 * 1000,
    });
}

export function getTaskMetricsOpts(range: TaskStatsRangeInput, ownerId: string | null = null) {
    return queryOptions({
        queryKey: TasksQueryKeys.metricsRange(range, ownerId),
        queryFn: () => getTaskMetrics(range, ownerId),
        staleTime: 60 * 1000,
    });
}

export function getTaskByIdOpts(taskId: string) {
    return queryOptions({
        queryKey: TasksQueryKeys.byId(taskId),
        queryFn: () => getTaskById(taskId),
        enabled: taskId.length > 0,
    });
}

async function getTaskList(
    path: string,
    query: Record<string, string | null>,
): Promise<TaskList> {
    const data = await apiRequest<TasksData>(path, {
        query,
        fallback: "Error al obtener tareas",
    });
    return { feedItems: (data.tasks ?? []).map(toTaskFeedItem) };
}

async function getTaskHistory(range: TaskStatsRangeInput, ownerId: string | null) {
    const data = await apiRequest<{ history: TaskHistoryRange }>("/api/v1/tasks/history", {
        query: { from: range.from, to: range.to, owner_user_id: ownerId },
        fallback: "Error al obtener historial",
    });
    if (!data.history) {
        throw new Error("La respuesta no incluyó el historial");
    }
    return data.history;
}

async function getTaskMetrics(range: TaskStatsRangeInput, ownerId: string | null) {
    const data = await apiRequest<{ metrics: TaskMetricsRange }>("/api/v1/tasks/metrics", {
        query: { from: range.from, to: range.to, owner_user_id: ownerId },
        fallback: "Error al obtener métricas",
    });
    if (!data.metrics) {
        throw new Error("La respuesta no incluyó las métricas");
    }
    return data.metrics;
}

async function getTasks() {
    const data = await apiRequest<TasksData>("/api/v1/tasks", {
        fallback: "Error al obtener tareas",
    });
    return { tasks: (data.tasks ?? []).map(hydrateTask) };
}

async function getTaskById(taskId: string): Promise<TaskDetail> {
    const data = await apiRequest<TaskData>(`/api/v1/tasks/${taskId}`, {
        fallback: "Error al obtener la tarea",
    });
    if (!data.task) {
        throw new Error("La respuesta no incluyó la tarea");
    }
    return { task: hydrateTask(data.task) };
}

async function updateTask(taskId: string, changes: UpdateTaskInput): Promise<TaskDetail> {
    const data = await apiRequest<TaskData>(`/api/v1/tasks/${taskId}`, {
        method: "PUT",
        body: changes,
        fallback: "Error al actualizar tarea",
    });
    if (!data.task) {
        throw new Error("La respuesta no incluyó la tarea");
    }
    return { task: hydrateTask(data.task) };
}

/**
 * Updates one task. Changes show at once in every cached list and in the
 * detail, requests for the same task run one after another, and a failed
 * request restores the previous values. Lists are read again only after the
 * last pending update, so a slow response cannot undo a newer tap.
 */
export function useUpdateTask(taskId: string) {
    const queryClient = useQueryClient();

    return useMutation({
        mutationKey: TasksQueryKeys.updateOf(taskId),
        scope: { id: `task-update:${taskId}` },
        mutationFn: (changes: UpdateTaskInput) => updateTask(taskId, changes),
        onMutate: async (changes) => {
            await Promise.all([
                queryClient.cancelQueries({ queryKey: TasksQueryKeys.listing() }),
                queryClient.cancelQueries({ queryKey: TasksQueryKeys.byId(taskId) }),
            ]);
            const previousItem = findListItem(queryClient, taskId);
            const previousDetail = queryClient.getQueryData<TaskDetail>(TasksQueryKeys.byId(taskId));

            replaceListItem(queryClient, taskId, (item) => applyToItem(item, changes));
            if (previousDetail) {
                queryClient.setQueryData<TaskDetail>(TasksQueryKeys.byId(taskId), {
                    task: applyToDetail(previousDetail.task, changes),
                });
            }
            return { previousItem, previousDetail };
        },
        onError: (error, _changes, context) => {
            const { previousItem, previousDetail } = context ?? {};
            if (previousItem) {
                replaceListItem(queryClient, taskId, () => previousItem);
            }
            if (previousDetail) {
                queryClient.setQueryData(TasksQueryKeys.byId(taskId), previousDetail);
            }
            toast.error(error.message || "No se pudo actualizar la misión.");
        },
        onSuccess: (detail, changes) => {
            if (queryClient.isMutating({ mutationKey: TasksQueryKeys.updateOf(taskId) }) === 1) {
                queryClient.setQueryData(TasksQueryKeys.byId(taskId), detail);
            }
            if (changes.apply_to_schedule) {
                void queryClient.invalidateQueries({ queryKey: schedulesQueryKey });
            }
        },
        onSettled: () => {
            if (queryClient.isMutating({ mutationKey: TasksQueryKeys.updates() }) === 1) {
                void queryClient.invalidateQueries({ queryKey: TasksQueryKeys.all() });
            }
        },
    });
}

/** The server dismisses a routine's task instead of deleting it. */
export function useDeleteTask(taskId: string) {
    const queryClient = useQueryClient();

    return useMutation({
        scope: { id: `task-update:${taskId}` },
        mutationFn: () =>
            apiRequest(`/api/v1/tasks/${taskId}`, {
                method: "DELETE",
                fallback: "No se pudo abandonar la misión.",
            }),
        onSuccess: () => {
            const detailKey = hashKey(TasksQueryKeys.byId(taskId));
            void queryClient.invalidateQueries({
                queryKey: TasksQueryKeys.all(),
                predicate: (query) => query.queryHash !== detailKey,
            });
        },
        onError: (error) => {
            toast.error(error.message);
        },
    });
}

function findListItem(queryClient: QueryClient, taskId: string) {
    return queryClient
        .getQueriesData<TaskList>({ queryKey: TasksQueryKeys.listing() })
        .flatMap(([, list]) => list?.feedItems ?? [])
        .find((item) => item.id === taskId);
}

function replaceListItem(
    queryClient: QueryClient,
    taskId: string,
    replace: (item: TaskFeedItem) => TaskFeedItem,
) {
    queryClient.setQueriesData<TaskList>({ queryKey: TasksQueryKeys.listing() }, (list) =>
        list
            ? {
                  ...list,
                  feedItems: list.feedItems.map((item) => (item.id === taskId ? replace(item) : item)),
              }
            : list,
    );
}

function applyToItem(item: TaskFeedItem, changes: UpdateTaskInput): TaskFeedItem {
    return {
        ...item,
        status_level: changes.status ?? item.status_level,
        current_count: changes.currentCount ?? item.current_count,
        title: changes.title ?? item.title,
        description: changes.description ?? item.description,
    };
}

function applyToDetail(task: TTask, changes: UpdateTaskInput): TTask {
    return {
        ...task,
        status: changes.status ?? task.status,
        currentCount: changes.currentCount ?? task.currentCount,
        notes: changes.notes ?? task.notes,
    };
}

export function hydrateTask(task: Partial<TTask>): TTask {
    const raw = task as RawTaskResponse;
    const date = raw.date ?? new Date().toISOString();
    const createdAt = raw.createdAt ?? raw.created_at ?? new Date().toISOString();
    const updatedAt = raw.updatedAt ?? createdAt;

    return {
        ...task,
        id: raw.id ?? "",
        scheduleTaskId: raw.scheduleTaskId ?? raw.schedule_id ?? "",
        title: raw.title ?? "",
        description: raw.description ?? null,
        priority: raw.priority ?? (raw.priority_level as TTask["priority"]) ?? "medium",
        status: raw.status ?? (raw.status_level as TTask["status"]) ?? "pending",
        date: parseDateString(String(date).slice(0, 10)),
        startTime: timeStringToDate(raw.schedule_start_time ?? wallClock(raw.startTime)),
        endTime: timeStringToDate(raw.schedule_end_time ?? wallClock(raw.endTime)),
        startDate: task.startDate ? new Date(task.startDate) : null,
        endDate: task.endDate ? new Date(task.endDate) : null,
        completedAt: raw.completedAt ? new Date(raw.completedAt) : raw.completed_at ? new Date(raw.completed_at) : null,
        actualStart: task.actualStart ? new Date(task.actualStart) : null,
        actualEnd: task.actualEnd ? new Date(task.actualEnd) : null,
        currentCount: raw.currentCount ?? raw.current_count ?? 0,
        targetCount: raw.targetCount ?? raw.target_count ?? null,
        notes: task.notes ?? null,
        frequency: task.frequency ?? null,
        frequencyConfig: task.frequencyConfig ?? raw.frequency_config ?? null,
        category: task.category ?? null,
        isRequired: task.isRequired ?? task.required ?? raw.is_required ?? false,
        required: task.required ?? task.isRequired ?? raw.is_required ?? false,
        canEdit: raw.canEdit ?? raw.can_edit ?? false,
        canApplyToSchedule: raw.canApplyToSchedule ?? raw.can_apply_to_schedule ?? false,
        duration: task.duration ?? raw.duration_minutes ?? null,
        createdAt: new Date(createdAt),
        updatedAt: new Date(updatedAt),
    } as TTask;
}

function toTaskFeedItem(task: RawTaskResponse): TaskFeedItem {
    return {
        category: task.category ?? null,
        completed_at: task.completed_at ?? (task.completedAt ? task.completedAt.toISOString() : null),
        created_at: task.created_at ?? task.createdAt?.toISOString() ?? new Date().toISOString(),
        current_count: task.current_count ?? task.currentCount ?? 0,
        description: task.description ?? "",
        duration_minutes: task.duration_minutes ?? task.duration ?? null,
        frequency_config: task.frequency_config ?? task.frequencyConfig ?? null,
        id: task.id ?? "",
        is_required: task.is_required ?? task.isRequired ?? task.required ?? false,
        priority_level: (task.priority_level ?? task.priority ?? "medium") as TaskFeedItem["priority_level"],
        schedule_end_time: task.schedule_end_time ?? dateToTimeString(task.endTime) ?? null,
        schedule_id: task.schedule_id ?? task.scheduleTaskId ?? "",
        schedule_start_time: task.schedule_start_time ?? dateToTimeString(task.startTime) ?? null,
        status_level: (task.status_level ?? task.status ?? "pending") as TaskFeedItem["status_level"],
        target_count: task.target_count ?? task.targetCount ?? null,
        title: task.title ?? "",
    };
}

/** The server sends schedule times as a clock reading labelled UTC: "2026-12-21T22:15:00Z" is 22:15. */
function wallClock(value: unknown) {
    return typeof value === "string" ? value.slice(11, 16) : null;
}

function timeStringToDate(value: string | null | undefined) {
    if (!value) {
        return null;
    }
    const date = new Date();
    const [hour, minute] = value.split(":").map(Number);
    date.setHours(hour ?? 0, minute ?? 0, 0, 0);
    return date;
}

function dateToTimeString(value: Date | null | undefined) {
    if (!value) {
        return null;
    }
    return toClock(value);
}
