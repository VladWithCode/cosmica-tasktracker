import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { TaskCard } from "./TaskCard";
import { feedItem } from "@/lib/testing";
import { TasksQueryKeys, type TaskList } from "@/queries/tasks";
import type { TaskFeedItem } from "@/types/task";

vi.mock("@tanstack/react-router", () => ({
    Link: ({ children }: { children: ReactNode }) => <a href="#detalle">{children}</a>,
}));

interface PendingRequest {
    body: Record<string, unknown>;
    reply: (ok: boolean) => void;
}

let requests: PendingRequest[];
let client: QueryClient;

beforeEach(() => {
    requests = [];
    client = new QueryClient();
    vi.stubGlobal("fetch", (_url: string, init: RequestInit) => {
        const body = JSON.parse(String(init.body)) as Record<string, unknown>;
        return new Promise<Response>((resolve) => {
            requests.push({
                body,
                reply: (ok) =>
                    resolve(
                        Response.json(
                            ok
                                ? { data: { task: { id: "task", ...body } }, error: null, message: "" }
                                : { data: null, error: "forbidden", message: "Sin permiso" },
                            { status: ok ? 200 : 403 },
                        ),
                    ),
            });
        });
    });
});

afterEach(() => {
    cleanup();
    client.clear();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

const listKey = TasksQueryKeys.today();
const cached = () => client.getQueryData<TaskList>(listKey)!.feedItems[0]!;

function CardFromCache() {
    const { data } = useQuery<TaskList>({
        queryKey: listKey,
        queryFn: () => ({ feedItems: [] }),
        enabled: false,
    });
    return data ? <TaskCard canEdit task={data.feedItems[0]!} /> : null;
}

function renderCard(task: TaskFeedItem) {
    client.setQueryData<TaskList>(listKey, { feedItems: [task] });
    render(
        <QueryClientProvider client={client}>
            <CardFromCache />
        </QueryClientProvider>,
    );
}

describe("<TaskCard />", () => {
    it("completes with one tap and undoes with a second one", async () => {
        renderCard(feedItem());

        fireEvent.click(screen.getByRole("button", { name: "Completar Leer" }));
        const undo = await screen.findByRole("button", { name: "Marcar Leer como pendiente" });
        expect(requests[0]!.body).toEqual({ status: "completed" });

        fireEvent.click(undo);
        await waitFor(() => expect(cached().status_level).toBe("pending"));
        expect(requests).toHaveLength(1);

        requests[0]!.reply(true);
        await waitFor(() => expect(requests).toHaveLength(2));
        expect(requests[1]!.body).toEqual({ status: "pending" });
        expect(cached().status_level).toBe("pending");
    });

    it("completes a counter at its target and reopens it when it drops", async () => {
        renderCard(feedItem({ target_count: 2, current_count: 1 }));

        fireEvent.click(screen.getByRole("button", { name: "Sumar uno a Leer" }));
        await waitFor(() => expect(cached().status_level).toBe("completed"));
        expect(requests[0]!.body).toEqual({ currentCount: 2, status: "completed" });

        fireEvent.click(await screen.findByRole("button", { name: "Restar uno a Leer" }));
        await waitFor(() => expect(cached()).toMatchObject({ current_count: 1, status_level: "in_progress" }));
    });

    it("rolls back and shows the server message when the update fails", async () => {
        const error = vi.spyOn(toast, "error").mockReturnValue(1);
        renderCard(feedItem());

        fireEvent.click(screen.getByRole("button", { name: "Completar Leer" }));
        await waitFor(() => expect(cached().status_level).toBe("completed"));

        requests[0]!.reply(false);
        await waitFor(() => expect(cached().status_level).toBe("pending"));
        expect(error).toHaveBeenCalledWith("Sin permiso");
    });

    it("offers no edit actions without edit access", () => {
        client.setQueryData<TaskList>(listKey, { feedItems: [] });
        render(
            <QueryClientProvider client={client}>
                <TaskCard canEdit={false} task={feedItem({ target_count: 3 })} />
            </QueryClientProvider>,
        );
        expect(screen.getByRole("button", { name: "Completar Leer" })).toHaveProperty("disabled", true);
        expect(screen.queryByRole("button", { name: /Más acciones/ })).toBeNull();
        expect(screen.queryByRole("button", { name: /Sumar uno/ })).toBeNull();
    });
});
