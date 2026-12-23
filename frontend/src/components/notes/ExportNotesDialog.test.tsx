import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ExportNotesDialog } from "./ExportNotesDialog";
import { lastDays, todayDateString } from "@/lib/date";

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));
const saveFile = vi.hoisted(() => vi.fn());
vi.mock("@/lib/saveFile", () => ({ saveFile }));

const onOpenChange = vi.fn();
let urls: string[];

function renderDialog(response: () => Response) {
    vi.stubGlobal("fetch", async (url: string) => {
        urls.push(url);
        return response();
    });
    render(
        <QueryClientProvider client={new QueryClient()}>
            <ExportNotesDialog onOpenChange={onOpenChange} open />
        </QueryClientProvider>,
    );
}

const zip = () =>
    new Response("zip", { headers: { "Content-Disposition": 'attachment; filename="cosmica-notas.zip"' } });

const submit = () => fireEvent.click(screen.getByRole("button", { name: "Exportar" }));

beforeEach(() => {
    urls = [];
    // Radix measures the radio buttons, which jsdom cannot do.
    vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
});

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
});

describe("ExportNotesDialog", () => {
    it("exports every note by default and closes", async () => {
        renderDialog(zip);
        submit();

        await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
        expect(urls).toEqual(["/api/v1/notes/export"]);
        expect(saveFile.mock.calls[0]![0].name).toBe("cosmica-notas.zip");
    });

    it("exports today only", async () => {
        renderDialog(zip);
        fireEvent.click(screen.getByRole("radio", { name: "Hoy" }));
        submit();

        const today = todayDateString();
        await waitFor(() => expect(urls).toEqual([`/api/v1/notes/export?from=${today}&to=${today}`]));
    });

    it("exports the chosen range", async () => {
        renderDialog(zip);
        fireEvent.click(screen.getByRole("radio", { name: "Rango" }));
        expect(screen.getByLabelText<HTMLInputElement>("Desde").value).toBe(lastDays(7).from);
        fireEvent.change(screen.getByLabelText("Desde"), { target: { value: "2026-01-05" } });
        fireEvent.change(screen.getByLabelText("Hasta"), { target: { value: "2026-02-10" } });
        submit();

        await waitFor(() => expect(urls).toEqual(["/api/v1/notes/export?from=2026-01-05&to=2026-02-10"]));
    });

    it("does not send a range that ends before it starts", async () => {
        renderDialog(zip);
        fireEvent.click(screen.getByRole("radio", { name: "Rango" }));
        fireEvent.change(screen.getByLabelText("Desde"), { target: { value: "2026-02-10" } });
        fireEvent.change(screen.getByLabelText("Hasta"), { target: { value: "2026-01-05" } });
        submit();

        expect(await screen.findByText("Debe ser igual o posterior a la inicial")).toBeTruthy();
        expect(urls).toEqual([]);
    });

    it("stays open and shows why nothing was exported", async () => {
        const message = "No tienes notas para exportar";
        renderDialog(() => Response.json({ data: null, error: message, message }, { status: 404 }));
        submit();

        expect(await screen.findByText(message)).toBeTruthy();
        expect(onOpenChange).not.toHaveBeenCalled();
        expect(saveFile).not.toHaveBeenCalled();

        fireEvent.click(screen.getByRole("radio", { name: "Rango" }));
        await waitFor(() => expect(screen.queryByText(message)).toBeNull());
        submit();
        expect(await screen.findByText(message)).toBeTruthy();
        fireEvent.change(screen.getByLabelText("Desde"), { target: { value: "2026-01-05" } });
        await waitFor(() => expect(screen.queryByText(message)).toBeNull());
    });
});
