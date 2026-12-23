import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BackupWindow } from "./BackupWindow";
import type { BackupResult, DriveStatus } from "@/types/backup";

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
});

const none = { new: 0, existing: 0 };

const noDrive = {
    configured: false,
    connected: false,
    email: "",
    needs_reconnect: false,
    last_backup_at: null,
    auto_backup: false,
    next_backup_at: null,
    problem: null,
};

/** Answers every request with `body`, except the Drive status. */
function stubFetch(body: unknown, status = 200, drive: DriveStatus = noDrive) {
    const requests: Array<{ url: string; init?: RequestInit }> = [];
    vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
        if (url === "/api/v1/backup/drive") {
            return Response.json({ data: { drive }, error: null, message: "" });
        }
        requests.push({ url, init });
        return Response.json(body, { status });
    });
    return requests;
}

function report(result: Partial<BackupResult>) {
    return {
        data: {
            exported_at: "2026-12-22T18:00:00Z",
            result: {
                schedules: none,
                tasks: none,
                completions: none,
                notes: none,
                stores: none,
                products: none,
                tickets: none,
                shopping_list: none,
                ...result,
            },
        },
        error: null,
        message: "ok",
    };
}

function renderWindow() {
    render(
        <QueryClientProvider client={new QueryClient()}>
            <BackupWindow />
        </QueryClientProvider>,
    );
}

function chooseFile() {
    renderWindow();
    const file = new File(["{}"], "respaldo.json.gz");
    fireEvent.change(screen.getByLabelText("Archivo de respaldo"), {
        target: { files: [file] },
    });
    return file;
}

describe("<BackupWindow />", () => {
    it("restores only after the preview is confirmed", async () => {
        const requests = stubFetch(report({ notes: { new: 1, existing: 2 } }));
        const file = chooseFile();

        expect(await screen.findByText("1 nueva · 2 ya guardadas")).toBeTruthy();
        expect(requests.map(({ url }) => url)).toEqual(["/api/v1/backup/preview"]);

        fireEvent.click(screen.getByRole("button", { name: "Agregar lo que falta" }));
        await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Respaldo restaurado."));
        expect(requests[1]!.url).toBe("/api/v1/backup/restore");
        expect(requests[1]!.init?.body).toBe(file);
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

    it("hides Google Drive when the server has no credentials", async () => {
        stubFetch({});
        renderWindow();

        await waitFor(() => expect(screen.getByText("Archivo")).toBeTruthy());
        expect(screen.queryByText("Google Drive")).toBeNull();
    });

    it("restores a backup from Google Drive", async () => {
        const drive = { ...noDrive, configured: true, connected: true, email: "ana@gmail.com" };
        const backup = {
            id: "file 1",
            name: "cosmica.json.gz",
            created_at: "2026-12-22T18:00:00Z",
            size_bytes: 10,
            from_this_account: false,
        };
        const requests = stubFetch(
            { data: { ...report({ notes: { new: 3, existing: 0 } }).data, backups: [backup] } },
            200,
            drive,
        );
        renderWindow();

        expect(await screen.findByText(/ana@gmail.com/)).toBeTruthy();
        fireEvent.click(screen.getByRole("button", { name: "Ver respaldos" }));
        expect(await screen.findByText("De otra cuenta")).toBeTruthy();
        fireEvent.click(screen.getByRole("button", { name: /^Restaurar el respaldo del/ }));

        expect(await screen.findByText("3 nuevas")).toBeTruthy();
        fireEvent.click(screen.getByRole("button", { name: "Agregar lo que falta" }));
        await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Respaldo restaurado."));
        const urls = requests.map(({ url }) => url);
        expect(urls).toContain("/api/v1/backup/drive/backups/file%201/preview");
        expect(urls).toContain("/api/v1/backup/drive/backups/file%201/restore");
    });

    it("turns the automatic backup on and says why it fails", async () => {
        const requests = stubFetch({}, 200, {
            ...noDrive,
            configured: true,
            connected: true,
            problem: "drive_full",
        });
        renderWindow();

        const autoBackup = await screen.findByRole("switch", { name: "Respaldo automático" });
        expect(autoBackup.getAttribute("aria-checked")).toBe("false");
        expect(screen.getByRole("alert").textContent).toMatch(/no tiene espacio/);

        fireEvent.click(autoBackup);
        await waitFor(() => expect(requests).toHaveLength(1));
        expect(requests[0]!.url).toBe("/api/v1/backup/drive/settings");
        expect(requests[0]!.init?.body).toBe(JSON.stringify({ auto_backup: true }));
    });

    it("asks to reconnect when the access was lost", async () => {
        stubFetch({}, 200, {
            ...noDrive,
            configured: true,
            connected: true,
            needs_reconnect: true,
        });
        renderWindow();

        expect(await screen.findByRole("button", { name: "Reconectar" })).toBeTruthy();
        expect(screen.queryByRole("button", { name: "Respaldar ahora" })).toBeNull();
    });
});
