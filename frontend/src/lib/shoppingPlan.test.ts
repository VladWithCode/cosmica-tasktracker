import { expect, it } from "vitest";
import { addToTicketForm, emptyTicketForm, emptyTicketItem } from "@/lib/schemas/ticketForm";
import type { ProductPrice, ShoppingItem } from "@/types/market";
import { planShopping } from "./shoppingPlan";

function item(name: string, packages: number, size: number): ShoppingItem {
    return { product_id: name, product_name: name, unit: "g", category: "", packages, size, checked: true };
}

function price(product: string, store: string, total_cents: number): ProductPrice {
    return {
        ticket_id: "t",
        product_id: product,
        store_id: store,
        store_name: store,
        kind: "purchase",
        date: "2026-12-01",
        packages: 1,
        size: 1000,
        total_cents,
        is_offer: false,
    };
}

it("compares one store with splitting the trip", () => {
    const plan = planShopping(
        {
            items: [item("Arroz", 2, 500), item("Frijol", 1, 2000), item("Sal", 1, 100)],
            prices: [
                price("Arroz", "A", 3000),
                price("Arroz", "B", 2500),
                price("Frijol", "A", 4000),
                price("Frijol", "B", 5000),
                price("Arroz", "C", 1000),
            ],
        },
        "2026-12-23",
    );
    expect(plan.unpriced).toEqual(["Sal"]);
    expect(plan.estimates.get("Arroz")).toEqual({ storeName: "C", cents: 1000 });
    expect(plan.splitCents).toBe(9000);
    expect(plan.split.map(({ storeName, products }) => [storeName, products])).toEqual([
        ["A", ["Frijol"]],
        ["C", ["Arroz"]],
    ]);
    expect(plan.single.map(({ storeName, totalCents, missing }) => [storeName, totalCents, missing])).toEqual([
        ["A", 11000, ["Sal"]],
        ["B", 12500, ["Sal"]],
        ["C", 1000, ["Frijol", "Sal"]],
    ]);
});

it("adds list products to a ticket without repeating or losing lines", () => {
    const list = [item("Arroz", 2, 500), item("Frijol", 1, 2000)];
    const fresh = addToTicketForm(emptyTicketForm(), list);
    expect(fresh.items.map(({ productName, packages, sizeAmount, sizeUnit }) => [productName, packages, sizeAmount, sizeUnit])).toEqual([
        ["Arroz", "2", "500", "g"],
        ["Frijol", "1", "2", "kg"],
    ]);

    const written = { ...emptyTicketItem(), productId: "Arroz", productName: "Arroz", total: "30" };
    const unsaved = { ...emptyTicketForm(), storeName: "Oxxo", items: [written, emptyTicketItem()] };
    const merged = addToTicketForm(unsaved, list);
    expect(merged.storeName).toBe("Oxxo");
    expect(merged.items[0]).toEqual(written);
    expect(merged.items.map(({ productName }) => productName)).toEqual(["Arroz", "Frijol"]);
});
