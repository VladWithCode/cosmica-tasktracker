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

/** One line of a ticket seen from its product. */
export interface ProductPrice {
    ticket_id: string;
    product_id: string;
    store_id: string;
    store_name: string;
    kind: TicketKind;
    date: string;
    packages: number;
    size: number;
    total_cents: number;
    is_offer: boolean;
}

export interface ProductPrices {
    product: Product;
    /** Every price, newest first. */
    history: ProductPrice[];
    /** What each store charges now, one per package size. Offers only fill gaps. */
    current: ProductPrice[];
}

export interface ShoppingItem {
    product_id: string;
    product_name: string;
    unit: ProductUnit;
    category: string;
    packages: number;
    size: number;
    checked: boolean;
}

export interface ShoppingList {
    items: ShoppingItem[];
    /** What each store charges now for the products of the list. */
    prices: ProductPrice[];
}

/** A product, by ID or as a new one, and how much of it. */
export interface ProductAmountInput {
    product_id?: string;
    new_product?: { name: string; unit: ProductUnit; category: string };
    packages: number;
    size: number;
}

export interface TicketItemInput extends ProductAmountInput {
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
