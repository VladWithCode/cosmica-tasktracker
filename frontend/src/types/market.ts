/** Every size is a whole number of grams, millilitres or pieces. */
export type ProductUnit = "g" | "ml" | "piece";

export type TicketKind = "purchase" | "price_check";

export interface Store {
    id: string;
    name: string;
    archived: boolean;
    in_use: boolean;
}

export interface Product {
    id: string;
    name: string;
    unit: ProductUnit;
    category: string;
    archived: boolean;
    /** Null while the product has no prices. */
    last_size: number | null;
}

export interface MarketCatalog {
    stores: Store[];
    products: Product[];
}

export interface TicketItem {
    product_id: string;
    product_name: string;
    unit: ProductUnit;
    category: string;
    packages: number;
    /** Content of one package, in the unit of the product. */
    size: number;
    /** What the whole line cost. */
    total_cents: number;
    is_offer: boolean;
}

export interface Ticket {
    id: string;
    store: { id: string; name: string };
    kind: TicketKind;
    date: string;
    total_cents: number;
    items: TicketItem[];
    created_at: string;
    updated_at: string;
}

export interface TicketItemInput {
    product_id?: string;
    new_product?: { name: string; unit: ProductUnit; category: string };
    packages: number;
    size: number;
    total_cents: number;
    is_offer: boolean;
}

export interface TicketInput {
    store_id?: string;
    new_store_name?: string;
    kind: TicketKind;
    date: string;
    items: TicketItemInput[];
}

export interface StoreInput {
    name: string;
    archived: boolean;
}

export interface ProductInput {
    name: string;
    unit: ProductUnit;
    category: string;
    archived: boolean;
}
