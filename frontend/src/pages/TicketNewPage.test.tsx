import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useTicketDraftStore } from "@/stores/ticketDraft";
import { TicketNewPage } from "./TicketNewPage";

const navigate = vi.hoisted(() => vi.fn());
vi.mock("@tanstack/react-router", () => ({
    useNavigate: () => navigate,
    useRouter: () => ({ history: { back: vi.fn() }, navigate }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const catalog = {
    stores: [{ id: "s1", name: "Walmart", archived: false, in_use: true }],
    products: [
        { id: "p1", name: "Café Olé", unit: "g", category: "Alimentos", archived: false, last_size: 1500 },
        { id: "p2", name: "Pan viejo", unit: "piece", category: "", archived: true, last_size: 1 },
    ],
};

beforeAll(() => {
    vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
    Element.prototype.scrollIntoView = () => {};
});
beforeEach(() => useTicketDraftStore.setState({ draft: null }));
afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

/** Answers the catalog, and `save` for each ticket sent. */
function stubFetch(save: () => Response) {
    const sent: Array<{ url: string; body: unknown }> = [];
    vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
        if (url === "/api/v1/market/catalog") {
            return Response.json({ data: catalog, error: null, message: "" });
        }
        sent.push({ url, body: JSON.parse(String(init?.body)) });
        return save();
    });
    return sent;
}

function open(userId = "u1") {
    render(
        <QueryClientProvider client={new QueryClient()}>
            <TicketNewPage userId={userId} />
        </QueryClientProvider>,
    );
}

async function choose(label: RegExp, search: string, option: string | RegExp) {
    fireEvent.click(await screen.findByRole("button", { name: label }));
    fireEvent.change(await screen.findByPlaceholderText(/^Buscar/), { target: { value: search } });
    fireEvent.click(await screen.findByRole("option", { name: option }));
}

const saved = () =>
    Response.json({
        data: { ticket: { id: "t", kind: "purchase", date: "2026-11-30", items: [] } },
        error: null,
        message: "",
    });

describe("<TicketNewPage />", () => {
    it("fills the last size of a known product and saves with a new store", async () => {
        const sent = stubFetch(saved);
        open();
        await choose(/^Tienda/, "Soriana", "Agregar «Soriana»");
        await choose(/^Producto 1/, "cafe", "Café Olé");
        expect((screen.getByLabelText("Contenido de cada uno") as HTMLInputElement).value).toBe("1.5");
        fireEvent.change(screen.getByLabelText("Importe total"), { target: { value: "300" } });
        expect(await screen.findByText("$200.00 por kg")).toBeTruthy();

        fireEvent.click(screen.getByRole("button", { name: "Guardar" }));
        await waitFor(() => expect(navigate).toHaveBeenCalled());
        expect(sent[0]!.body).toMatchObject({
            new_store_name: "Soriana",
            items: [{ product_id: "p1", packages: 1, size: 1500, total_cents: 30000 }],
        });
        expect(navigate.mock.calls[0]![0]).toMatchObject({ to: "/market", search: { month: "2026-11" } });
        expect(useTicketDraftStore.getState().draft).toBeNull();
    });

    it("suggests archived products only when they are searched", async () => {
        stubFetch(saved);
        open();
        fireEvent.click(await screen.findByRole("button", { name: "Producto 1" }));
        expect(await screen.findByRole("option", { name: "Café Olé" })).toBeTruthy();
        expect(screen.queryByRole("option", { name: /Pan viejo/ })).toBeNull();
        fireEvent.change(screen.getByPlaceholderText("Buscar producto"), { target: { value: "PAN VIEJO" } });
        expect(await screen.findByRole("option", { name: /Pan viejo/ })).toBeTruthy();
        expect(screen.queryByRole("option", { name: /Agregar/ })).toBeNull();
    });

    it("keeps the draft and its ID when the connection fails", async () => {
        const sent = stubFetch(() => {
            throw new TypeError("Failed to fetch");
        });
        open();
        await choose(/^Tienda/, "Walm", "Walmart");
        await choose(/^Producto 1/, "cafe", "Café Olé");
        fireEvent.change(screen.getByLabelText("Importe total"), { target: { value: "300" } });
        fireEvent.click(screen.getByRole("button", { name: "Guardar" }));
        expect((await screen.findByRole("alert")).textContent).toMatch(/No hay conexión/);
        cleanup();

        open();
        expect(await screen.findByText(/Tienes este ticket sin guardar/)).toBeTruthy();
        fireEvent.click(screen.getByRole("button", { name: "Guardar" }));
        await waitFor(() => expect(sent).toHaveLength(2));
        expect(sent[1]).toEqual(sent[0]);
    });

    it("does not show the draft to another account", async () => {
        stubFetch(saved);
        open();
        await choose(/^Tienda/, "Walm", "Walmart");
        cleanup();

        open("u2");
        expect(await screen.findByText(/Registra lo que compraste/)).toBeTruthy();
        expect(screen.queryByText("Walmart")).toBeNull();
    });

    it("asks for the unit of a new product", async () => {
        const sent = stubFetch(saved);
        open();
        await choose(/^Tienda/, "Walm", "Walmart");
        await choose(/^Producto 1/, "Leche", "Agregar «Leche»");
        fireEvent.change(screen.getByLabelText("Contenido de cada uno"), { target: { value: "1" } });
        fireEvent.change(screen.getByLabelText("Importe total"), { target: { value: "28" } });
        fireEvent.click(screen.getByRole("button", { name: "Guardar" }));
        expect(await screen.findByText("Elige la unidad")).toBeTruthy();
        expect(sent).toHaveLength(0);
    });
});
