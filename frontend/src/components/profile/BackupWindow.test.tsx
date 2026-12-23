import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BackupWindow } from "./BackupWindow";
import type { BackupResult } from "@/types/backup";

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
});

const none = { new: 0, existing: 0 };

function stubFetch(body: unknown, status = 200) {
    const fetchMock = vi.fn(
        async (_url: string, _init?: RequestInit) =>
            new Response(JSON.stringify(body), { status }),
    );
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
}

function report(result: Partial<BackupResult>) {
    return {
        data: {
            exported_at: "2026-12-22T18:00:00Z",
            result: { schedules: none, tasks: none, completions: none, notes: none, ...result },
        },
        error: null,
        message: "ok",
    };
}

function chooseFile() {
    render(
        <QueryClientProvider client={new QueryClient()}>
            <BackupWindow />
        </QueryClientProvider>,
    );
    const file = new File(["{}"], "respaldo.json.gz");
    fireEvent.change(screen.getByLabelText("Archivo de respaldo"), {
        target: { files: [file] },
    });
    return file;
}

describe("<BackupWindow />", () => {
    it("restores only after the preview is confirmed", async () => {
        const fetchMock = stubFetch(report({ notes: { new: 1, existing: 2 } }));
        const file = chooseFile();

        expect(await screen.findByText("1 nueva · 2 ya guardadas")).toBeTruthy();
        expect(fetchMock.mock.calls.map(([url]) => url)).toEqual(["/api/v1/backup/preview"]);

        fireEvent.click(screen.getByRole("button", { name: "Agregar lo que falta" }));
        await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Respaldo restaurado."));
        expect(fetchMock.mock.calls[1][0]).toBe("/api/v1/backup/restore");
        expect(fetchMock.mock.calls[1][1]?.body).toBe(file);
        expect(screen.queryByRole("dialog")).toBeNull();
    });

    it("offers nothing to add when the account already has everything", async () => {
        stubFetch(report({ notes: { new: 0, existing: 2 } }));
        chooseFile();

        expect(await screen.findByText(/Ya tienes todo/)).toBeTruthy();
        expect(screen.queryByRole("button", { name: "Agregar lo que falta" })).toBeNull();
    });

    it("says when the backup is empty", async () => {
        stubFetch(report({}));
        chooseFile();

        expect(await screen.findByText("Este respaldo está vacío.")).toBeTruthy();
        expect(screen.queryByRole("button", { name: "Agregar lo que falta" })).toBeNull();
    });

    it("shows the server message for an invalid file", async () => {
        const message = "El archivo no es un respaldo válido";
        stubFetch({ data: null, error: "backup_invalid", message }, 422);
        chooseFile();

        await waitFor(() => expect(toast.error).toHaveBeenCalledWith(message));
        expect(screen.queryByRole("dialog")).toBeNull();
    });
});
