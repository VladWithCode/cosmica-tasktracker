import { estimateCents } from "@/lib/market";
import { rankStores } from "@/lib/marketPrices";
import type { ShoppingItem, ShoppingList } from "@/types/market";

export interface StoreTrip {
    storeId: string;
    storeName: string;
    totalCents: number;
    /** Names of the products bought there. */
    products: string[];
    /** Names of the products without a known price there. */
    missing: string[];
}

export interface ItemEstimate {
    storeName: string;
    cents: number;
}

export interface ShoppingPlan {
    /** By product ID, at its best store. Products without prices are left out. */
    estimates: Map<string, ItemEstimate>;
    /** Buying everything in one store: the most complete first, then the cheapest. */
    single: StoreTrip[];
    /** Buying each product in its best store, one trip per store. */
    split: StoreTrip[];
    splitCents: number;
    /** Names of the products without a known price anywhere. */
    unpriced: string[];
}

/** Estimates the cost of the list with the last known price of each store. */
export function planShopping({ items, prices }: ShoppingList, today: string): ShoppingPlan {
    const estimates = new Map<string, ItemEstimate>();
    const single = new Map<string, StoreTrip>();
    const split = new Map<string, StoreTrip>();
    const unpriced: string[] = [];
    const priced: Array<{ item: ShoppingItem; stores: Set<string> }> = [];

    const add = (trips: Map<string, StoreTrip>, storeId: string, storeName: string, name: string, cents: number) => {
        const trip = trips.get(storeId) ?? { storeId, storeName, totalCents: 0, products: [], missing: [] };
        trip.totalCents += cents;
        trip.products.push(name);
        trips.set(storeId, trip);
    };

    for (const item of items) {
        const name = item.product_name;
        const stores = rankStores(
            prices.filter(({ product_id }) => product_id === item.product_id),
            item.unit,
            today,
        );
        priced.push({ item, stores: new Set(stores.map(({ store_id }) => store_id)) });
        const best = stores[0];
        if (!best) {
            unpriced.push(name);
            continue;
        }
        const cents = estimateCents(item, best.unitCents);
        estimates.set(item.product_id, { storeName: best.store_name, cents });
        add(split, best.store_id, best.store_name, name, cents);
        for (const store of stores) {
            add(single, store.store_id, store.store_name, name, estimateCents(item, store.unitCents));
        }
    }
    for (const trip of single.values()) {
        trip.missing = priced
            .filter(({ stores }) => !stores.has(trip.storeId))
            .map(({ item }) => item.product_name);
    }

    const splitTrips = [...split.values()].sort((a, b) => b.totalCents - a.totalCents);
    return {
        estimates,
        single: [...single.values()].sort(
            (a, b) => a.missing.length - b.missing.length || a.totalCents - b.totalCents,
        ),
        split: splitTrips,
        splitCents: splitTrips.reduce((total, trip) => total + trip.totalCents, 0),
        unpriced,
    };
}
