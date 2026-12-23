import { addDays } from "@/lib/date";
import { unitPrice } from "@/lib/market";
import type { ProductPrice, ProductUnit, Ticket } from "@/types/market";

/** Prices older than this say little about what a store charges today. */
export const freshPriceDays = 90;

export interface StorePrice extends ProductPrice {
    /** Cents per kg, L or piece. */
    unitCents: number;
    isOld: boolean;
}

/**
 * One price per store, best first. Recent regular prices come first, then
 * recent offers, which may be over, and old prices last.
 */
export function rankStores(current: ProductPrice[], unit: ProductUnit, today: string): StorePrice[] {
    const oldest = addDays(today, -freshPriceDays);
    const ranked = current
        .map((price) => ({ ...price, unitCents: unitPrice(price, unit), isOld: price.date < oldest }))
        .sort((a, b) => reliability(a) - reliability(b) || a.unitCents - b.unitCents);
    const seen = new Set<string>();
    return ranked.filter(({ store_id }) => !seen.has(store_id) && seen.add(store_id));
}

/** A price that can be called the best: recent, and not a promotion. */
export function isReliable(price: StorePrice): boolean {
    return reliability(price) === 0;
}

function reliability(price: StorePrice): number {
    if (price.isOld) {
        return 2;
    }
    return price.is_offer ? 1 : 0;
}

export interface PriceChange {
    last: ProductPrice;
    previous: ProductPrice;
    /** 0.05 means 5% more expensive. */
    ratio: number;
}

/**
 * The latest change of a regular price within one store: another store or an
 * offer would say nothing about prices going up. `history` is newest first.
 */
export function lastPriceChange(history: ProductPrice[], unit: ProductUnit): PriceChange | null {
    const regular = history.filter(({ is_offer }) => !is_offer);
    for (const [index, last] of regular.entries()) {
        const previous = regular
            .slice(index + 1)
            .find(({ store_id, date }) => store_id === last.store_id && date < last.date);
        if (previous) {
            return { last, previous, ratio: unitPrice(last, unit) / unitPrice(previous, unit) - 1 };
        }
    }
    return null;
}

/** "+5.2%", "−3%" or "Sin cambio" */
export function formatChange(ratio: number): string {
    const percent = Math.round(ratio * 1000) / 10;
    if (percent === 0) {
        return "Sin cambio";
    }
    return `${percent > 0 ? "+" : "−"}${Math.abs(percent)}%`;
}

export interface SpendingRow {
    name: string;
    cents: number;
}

const maxSpendingRows = 6;

/** Where the money went, most first. What does not fit is added up at the end. */
export function spendingBy(group: "category" | "store", purchases: Ticket[]): SpendingRow[] {
    const totals = new Map<string, number>();
    const add = (name: string, cents: number) => totals.set(name, (totals.get(name) ?? 0) + cents);
    for (const ticket of purchases) {
        if (group === "store") {
            add(ticket.store.name, ticket.total_cents);
            continue;
        }
        for (const item of ticket.items) {
            add(item.category || "Sin categoría", item.total_cents);
        }
    }

    const rows = [...totals].map(([name, cents]) => ({ name, cents })).sort((a, b) => b.cents - a.cents);
    if (rows.length <= maxSpendingRows) {
        return rows;
    }
    const rest = rows.slice(maxSpendingRows - 1);
    return [
        ...rows.slice(0, maxSpendingRows - 1),
        { name: `Otras ${rest.length}`, cents: rest.reduce((total, { cents }) => total + cents, 0) },
    ];
}

/** Round values that enclose the prices, for the axis of a chart. */
export function priceTicks(values: number[]): number[] {
    let min = Math.min(...values);
    let max = Math.max(...values);
    if (min === max) {
        min *= 0.9;
        max *= 1.1;
    }
    const rough = (max - min) / 2;
    const magnitude = 10 ** Math.floor(Math.log10(rough));
    const step = [1, 2, 5, 10].map((factor) => factor * magnitude).find((size) => size >= rough)!;
    const first = Math.floor(min / step);
    const last = Math.ceil(max / step);
    return Array.from({ length: last - first + 1 }, (_, index) => (first + index) * step);
}
