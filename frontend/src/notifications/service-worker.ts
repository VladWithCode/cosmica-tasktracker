/// <reference lib="webworker" />
import { precacheAndRoute } from "workbox-precaching";
import { apiFetch } from "@/lib/apiFetch";
import type { WorkerMessage } from "./workerMessages";

declare const self: ServiceWorkerGlobalScope;

interface PushPayload {
    actions?: Array<{
        action: string;
        icon?: string;
        title: string;
    }>;
    badge?: string;
    body?: string;
    data?: Record<string, string>;
    icon?: string;
    requireInteraction?: boolean;
    tag?: string;
    taskId?: string;
    title?: string;
    url?: string;
}

type NotificationOptionsWithActions = NotificationOptions & {
    actions?: Array<{
        action: string;
        icon?: string;
        title: string;
    }>;
};

precacheAndRoute(self.__WB_MANIFEST);

self.addEventListener("install", () => {
    self.skipWaiting();
});

self.addEventListener("activate", (event) => {
    event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
    const payload = readPushPayload(event);
    const url = payload.url || payload.data?.url || "/tasks";

    const options: NotificationOptionsWithActions = {
            actions: payload.actions || [{ action: "view", title: "Ver misiones" }],
            badge: payload.badge || "/badge-72x72.png",
            body: payload.body || "Tienes misiones próximas o pendientes.",
            data: {
                taskId: payload.taskId || payload.data?.taskId || "",
                url,
                ...payload.data,
            },
            icon: payload.icon || "/icon-192x192.png",
            requireInteraction: payload.requireInteraction ?? false,
            tag: payload.tag || "routine-ritual-task-reminder",
    };

    event.waitUntil(
        Promise.all([
            self.registration.showNotification(payload.title || "Cosmica Tasktracker", options),
            notifyWindows({ type: "push-received" }),
        ]),
    );
});

self.addEventListener("notificationclick", (event) => {
    event.notification.close();

    const { taskId, url } = (event.notification.data ?? {}) as { taskId?: string; url?: string };

    if (event.action === "complete" && taskId) {
        event.waitUntil(completeTask(taskId).catch(() => openOrFocusClient(`/tasks/${taskId}`)));
        return;
    }

    event.waitUntil(openOrFocusClient(url || "/tasks"));
});

function readPushPayload(event: PushEvent): PushPayload {
    if (!event.data) {
        return {};
    }

    try {
        return event.data.json() as PushPayload;
    } catch (error) {
        return {
            body: event.data.text(),
        };
    }
}

async function completeTask(taskId: string) {
    const response = await apiFetch(`/api/v1/tasks/${encodeURIComponent(taskId)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status_level: "completed" }),
    });
    if (!response.ok) {
        throw new Error(`The server answered ${response.status}`);
    }
    await notifyWindows({ type: "task-completed" });
}

async function notifyWindows(message: WorkerMessage) {
    const windows = await self.clients.matchAll({ includeUncontrolled: true, type: "window" });
    for (const client of windows) {
        client.postMessage(message);
    }
}

async function openOrFocusClient(targetURL: string) {
    const url = new URL(targetURL, self.location.origin).href;
    const clients = await self.clients.matchAll({
        includeUncontrolled: true,
        type: "window",
    });

    for (const client of clients) {
        if ("focus" in client && client.url === url) {
            return client.focus();
        }
    }

    if (self.clients.openWindow) {
        return self.clients.openWindow(url);
    }
}
