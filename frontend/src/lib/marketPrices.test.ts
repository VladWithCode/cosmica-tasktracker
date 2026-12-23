import { describe, expect, it } from "vitest";
import type { ProductPrice, Ticket } from "@/types/market";
import { formatChange, isReliable, lastPriceChange, priceTicks, rankStores, spendingBy } from "./marketPrices";

const today = "2026-12-23";

function price(store: string, total_cents: number, overrides: Partial<ProductPrice> = {}): ProductPrice {
    return {
        ticket_id: `${store}-${total_cents}`,
        product_id: "p",
        store_id: store,
        store_name: store,
        kind: "purchase",
        date: "2026-12-01",
        packages: 1,
        size: 1000,
        total_cents,
        is_offer: false,
        ...overrides,
    };
}

describe("rankStores", () => {
    it("keeps the best size of each store and ranks by unit price", () => {
        const ranked = rankStores(
            [price("Oxxo", 3000), price("Walmart", 2800), price("Walmart", 3900, { size: 1500 })],
            "ml",
            today,
        );
        expect(ranked.map(({ store_name, unitCents }) => [store_name, unitCents])).toEqual([
            ["Walmart", 2600],
            ["Oxxo", 3000],
        ]);
    });

    it("puts offers and old prices after recent regular ones, however cheap", () => {
        const ranked = rankStores(
            [
                price("Old", 100, { date: "2026-09-23" }),
                price("Offer", 200, { is_offer: true }),
                price("Regular", 3000),
                price("Limit", 3100, { date: "2026-09-24" }),
            ],
            "ml",
            today,
        );
        expect(ranked.map(({ store_name }) => store_name)).toEqual(["Regular", "Limit", "Offer", "Old"]);
        expect(ranked.map(isReliable)).toEqual([true, true, false, false]);
    });
});

it("measures the latest change within one store, without offers", () => {
    const history = [
        price("B", 9000),
        price("A", 1000, { is_offer: true }),
        price("A", 2100),
        price("A", 4200, { size: 2000 }),
        price("A", 2000, { date: "2026-11-01" }),
    ];
    const change = lastPriceChange(history, "ml")!;
    expect([change.last.total_cents, change.previous.total_cents]).toEqual([2100, 2000]);
    expect(formatChange(change.ratio)).toBe("+5%");
    expect(lastPriceChange(history.slice(0, 4), "ml")).toBeNull();
    expect(formatChange(-0.032)).toBe("−3.2%");
    expect(formatChange(0.0001)).toBe("Sin cambio");
});

it("adds up spending and folds the smallest rows", () => {
    const ticket = (store: string, items: Array<[string, number]>) =>
        ({
            store: { id: store, name: store },
            total_cents: items.reduce((sum, [, cents]) => sum + cents, 0),
            items: items.map(([category, total_cents]) => ({ category, total_cents })),
        }) as unknown as Ticket;
    const purchases = [
        ticket("A", [["Alimentos", 500], ["", 100]]),
        ticket("B", [["Alimentos", 300]]),
    ];
    expect(spendingBy("category", purchases)).toEqual([
        { name: "Alimentos", cents: 800 },
        { name: "Sin categoría", cents: 100 },
    ]);
    expect(spendingBy("store", purchases)).toEqual([
        { name: "A", cents: 600 },
        { name: "B", cents: 300 },
    ]);
    const many = Array.from({ length: 8 }, (_, index) => ticket(`T${index}`, [["x", 100 * (8 - index)]]));
    const rows = spendingBy("store", many);
    expect(rows).toHaveLength(6);
    expect(rows[5]).toEqual({ name: "Otras 3", cents: 600 });
});

it("encloses the prices with a few round ticks", () => {
    expect(priceTicks([2600, 3010])).toEqual([2500, 3000, 3500]);
    for (const values of [[2800], [5, 7], [1999, 25000], [100, 101]]) {
        const ticks = priceTicks(values);
        expect(ticks.length).toBeGreaterThan(1);
        expect(ticks.length).toBeLessThan(6);
        expect(ticks[0]!).toBeLessThanOrEqual(Math.min(...values));
        expect(ticks.at(-1)!).toBeGreaterThanOrEqual(Math.max(...values));
    }
});
