import { describe, expect, it } from "vitest";
import { addDays, todayDateString } from "@/lib/date";
import type { Ticket } from "@/types/market";
import {
    emptyTicketForm,
    emptyTicketItem,
    hasTicketContent,
    ticketFormSchema,
    ticketToForm,
    toTicketInput,
    type TicketFormValues,
} from "./ticketForm";

function filled(overrides: Partial<TicketFormValues> = {}): TicketFormValues {
    return {
        ...emptyTicketForm(),
        storeName: "Walmart",
        items: [
            { ...emptyTicketItem(), productName: "Leche", sizeAmount: "1.5", sizeUnit: "l", total: "39" },
        ],
        ...overrides,
    };
}

function errorPaths(values: TicketFormValues) {
    const result = ticketFormSchema.safeParse(values);
    return result.success ? [] : result.error.issues.map((issue) => issue.path.join("."));
}

describe("ticketFormSchema", () => {
    it("points at every missing field", () => {
        expect(errorPaths(filled())).toEqual([]);
        expect(errorPaths(emptyTicketForm()).sort()).toEqual([
            "items.0.productName",
            "items.0.sizeAmount",
            "items.0.sizeUnit",
            "items.0.total",
            "storeName",
        ]);
    });

    it("rejects future dates and packages that are not whole", () => {
        expect(errorPaths(filled({ date: addDays(todayDateString(), 1) }))).toEqual(["date"]);
        const [item] = filled().items;
        expect(errorPaths(filled({ items: [{ ...item!, packages: "0" }] }))).toEqual(["items.0.packages"]);
        expect(errorPaths(filled({ items: [{ ...item!, packages: "1.5" }] }))).toEqual(["items.0.packages"]);
    });
});

it("sends new names, or the IDs of what already exists", () => {
    const [milk] = filled().items;
    expect(
        toTicketInput(
            filled({ date: "2026-12-01", items: [milk!, { ...milk!, productId: "p1", packages: "2" }] }),
        ),
    ).toEqual({
        new_store_name: "Walmart",
        kind: "purchase",
        date: "2026-12-01",
        items: [
            {
                new_product: { name: "Leche", unit: "ml", category: "" },
                packages: 1,
                size: 1500,
                total_cents: 3900,
                is_offer: false,
            },
            { product_id: "p1", packages: 2, size: 1500, total_cents: 3900, is_offer: false },
        ],
    });
    expect(toTicketInput(filled({ storeId: "s1" }))).toMatchObject({ store_id: "s1" });
});

it("keeps a saved ticket the same through the form", () => {
    const ticket: Ticket = {
        id: "t1",
        store: { id: "s1", name: "Walmart" },
        kind: "price_check",
        date: "2026-12-01",
        total_cents: 4409,
        items: [
            {
                product_id: "p1",
                product_name: "Jitomate",
                unit: "g",
                category: "Alimentos",
                packages: 1,
                size: 1340,
                total_cents: 4409,
                is_offer: true,
            },
        ],
        created_at: "",
        updated_at: "",
    };
    expect(toTicketInput(ticketToForm(ticket))).toEqual({
        store_id: "s1",
        kind: "price_check",
        date: "2026-12-01",
        items: [{ product_id: "p1", packages: 1, size: 1340, total_cents: 4409, is_offer: true }],
    });
});

it("knows when a draft is worth keeping", () => {
    expect(hasTicketContent(emptyTicketForm())).toBe(false);
    expect(hasTicketContent(filled())).toBe(true);
});
