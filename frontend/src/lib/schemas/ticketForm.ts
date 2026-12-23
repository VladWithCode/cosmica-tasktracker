import { z } from "zod";
import { todayDateString } from "@/lib/date";
import { parseCents, parseSize, sizeUnitKeys, sizeUnits, splitSize, type SizeUnit } from "@/lib/market";
import type {
    Product,
    ProductAmountInput,
    ShoppingItem,
    Ticket,
    TicketInput,
    TicketItem,
} from "@/types/market";

const maxPackages = 1000;
const maxSize = 1_000_000;
const maxCents = 100_000_000;
export const maxTicketItems = 200;

/** Which product and how much of it, in tickets and in the shopping list. */
const productAmountShape = {
    /** Empty for a product that will be created when this is saved. */
    productId: z.string(),
    productName: z.string().trim().min(1, "Elige un producto").max(120, "Usa máximo 120 caracteres"),
    category: z.string().trim().max(60, "Usa máximo 60 caracteres"),
    packages: z
        .string()
        .trim()
        .refine((value) => /^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= maxPackages, {
            message: "De 1 a 1000",
        }),
    sizeAmount: z.string(),
    /** Starts empty for a new product: its unit cannot change once it has prices. */
    sizeUnit: z.union([z.enum(sizeUnitKeys), z.literal("")]),
};

export type ProductAmountValues = z.infer<z.ZodObject<typeof productAmountShape>>;

function checkSize(item: ProductAmountValues, context: z.RefinementCtx) {
    if (item.sizeUnit === "") {
        context.addIssue({ code: "custom", message: "Elige la unidad", path: ["sizeUnit"] });
    }
    const size = parseSize(item.sizeAmount, item.sizeUnit || "g");
    if (size === null || size < 1 || size > maxSize) {
        context.addIssue({ code: "custom", message: "Escribe cuánto trae", path: ["sizeAmount"] });
    }
}

export const productAmountSchema = z.object(productAmountShape).superRefine(checkSize);

const ticketItemSchema = z
    .object({ ...productAmountShape, total: z.string(), isOffer: z.boolean() })
    .superRefine((item, context) => {
        checkSize(item, context);
        const cents = parseCents(item.total);
        if (cents === null || cents < 1 || cents > maxCents) {
            context.addIssue({ code: "custom", message: "Escribe el importe", path: ["total"] });
        }
    });

export const ticketFormSchema = z.object({
    kind: z.enum(["purchase", "price_check"]),
    /** Empty for a store that will be created with the ticket. */
    storeId: z.string(),
    storeName: z.string().trim().min(1, "Elige una tienda").max(120, "Usa máximo 120 caracteres"),
    date: z
        .string()
        .min(1, "Elige una fecha")
        .refine((date) => date >= "2000-01-01", "Elige una fecha válida")
        .refine((date) => date <= todayDateString(), "La fecha no puede ser futura"),
    items: z.array(ticketItemSchema).min(1, "Agrega al menos un producto").max(maxTicketItems),
});

export type TicketFormValues = z.infer<typeof ticketFormSchema>;
export type TicketItemValues = TicketFormValues["items"][number];

export const emptyProductAmount: ProductAmountValues = {
    productId: "",
    productName: "",
    category: "",
    packages: "1",
    sizeAmount: "",
    sizeUnit: "",
};

export function emptyTicketItem(): TicketItemValues {
    return { ...emptyProductAmount, total: "", isOffer: false };
}

export function emptyTicketForm(): TicketFormValues {
    return {
        kind: "purchase",
        storeId: "",
        storeName: "",
        date: todayDateString(),
        items: [emptyTicketItem()],
    };
}

/** The size bought last time is the best guess for this time. */
export function sizeForProduct(product: Product): { sizeAmount: string; sizeUnit: SizeUnit } {
    if (product.last_size === null) {
        return { sizeAmount: "", sizeUnit: product.unit };
    }
    const { amount, unit } = splitSize(product.last_size, product.unit);
    return { sizeAmount: amount, sizeUnit: unit };
}

export function ticketToForm(ticket: Ticket): TicketFormValues {
    return {
        kind: ticket.kind,
        storeId: ticket.store.id,
        storeName: ticket.store.name,
        date: ticket.date,
        items: ticket.items.map((item) => ({
            ...toAmountValues(item),
            total: (item.total_cents / 100).toFixed(2),
            isOffer: item.is_offer,
        })),
    };
}

function toAmountValues(item: Omit<ShoppingItem, "checked">): ProductAmountValues {
    const { amount, unit } = splitSize(item.size, item.unit);
    return {
        productId: item.product_id,
        productName: item.product_name,
        category: item.category,
        packages: String(item.packages),
        sizeAmount: amount,
        sizeUnit: unit,
    };
}

/** Adds the products of the shopping list that the ticket does not have yet. */
export function addToTicketForm(values: TicketFormValues, items: ShoppingItem[]): TicketFormValues {
    const written = values.items.filter((item) => item.productName !== "" || item.total !== "");
    const known = new Set(written.map(({ productId }) => productId));
    return {
        ...values,
        items: [
            ...written,
            ...items
                .filter(({ product_id }) => !known.has(product_id))
                .map((item) => ({ ...toAmountValues(item), total: "", isOffer: false })),
        ],
    };
}

/** Expects values that passed the schema. */
export function toTicketInput(values: TicketFormValues): TicketInput {
    return {
        ...(values.storeId ? { store_id: values.storeId } : { new_store_name: values.storeName }),
        kind: values.kind,
        date: values.date,
        items: values.items.map((item) => ({
            ...toProductAmountInput(item),
            total_cents: parseCents(item.total) ?? 0,
            is_offer: item.isOffer,
        })),
    };
}

/** Expects values that passed the schema. */
export function toProductAmountInput(item: ProductAmountValues): ProductAmountInput {
    const sizeUnit = item.sizeUnit || "piece";
    const { unit } = sizeUnits[sizeUnit];
    return {
        ...(item.productId
            ? { product_id: item.productId }
            : { new_product: { name: item.productName, unit, category: item.category } }),
        packages: Number(item.packages),
        size: parseSize(item.sizeAmount, sizeUnit) ?? 0,
    };
}

/** What a line being typed is worth so far, or null while a number is missing. */
export function readTicketLine(
    item: TicketItemValues,
): Pick<TicketItem, "packages" | "size" | "total_cents" | "unit"> | null {
    if (item.sizeUnit === "") {
        return null;
    }
    const packages = Number(item.packages);
    const size = parseSize(item.sizeAmount, item.sizeUnit);
    const cents = parseCents(item.total);
    return Number.isInteger(packages) && packages > 0 && size && cents
        ? { packages, size, total_cents: cents, unit: sizeUnits[item.sizeUnit].unit }
        : null;
}

/** Lines without a readable amount count as zero. */
export function ticketFormTotal(items: TicketItemValues[]): number {
    return items.reduce((total, item) => total + (parseCents(item.total) ?? 0), 0);
}

/** True once there is something the user would miss. */
export function hasTicketContent(values: TicketFormValues): boolean {
    return (
        values.storeName !== "" ||
        values.items.length > 1 ||
        values.items.some((item) => item.productName !== "" || item.total !== "")
    );
}
