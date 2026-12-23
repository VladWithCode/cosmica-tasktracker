import { addDays, shiftMonth } from "@/lib/date";
import type { ProductUnit } from "@/types/market";

/** The units a person can type. Each one belongs to the unit the server stores. */
export const sizeUnits = {
    g: { label: "g", unit: "g", factor: 1 },
    kg: { label: "kg", unit: "g", factor: 1000 },
    ml: { label: "ml", unit: "ml", factor: 1 },
    l: { label: "L", unit: "ml", factor: 1000 },
    piece: { label: "pz", unit: "piece", factor: 1 },
} as const satisfies Record<string, { label: string; unit: ProductUnit; factor: number }>;

export type SizeUnit = keyof typeof sizeUnits;

export const sizeUnitKeys = Object.keys(sizeUnits) as SizeUnit[];

export const productUnitLabels: Record<ProductUnit, string> = {
    g: "Peso (g, kg)",
    ml: "Volumen (ml, L)",
    piece: "Piezas",
};

/** The unit prices are compared in. */
const priceUnits: Record<ProductUnit, SizeUnit> = { g: "kg", ml: "l", piece: "piece" };

export const suggestedCategories = [
    "Alimentos",
    "Bebidas",
    "Farmacia",
    "Higiene",
    "Hogar",
    "Limpieza",
    "Mascotas",
];

const moneyFormat = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });

/** "$1,250.50" */
export function formatMoney(cents: number): string {
    return moneyFormat.format(cents / 100);
}

/** Reads "1250.5" or "1,250.50". A lone comma is not a decimal point in Mexico. */
export function parseDecimal(text: string): number | null {
    const value = text.trim();
    if (!/^(\d+|\d{1,3}(,\d{3})+)?(\.\d+)?$/.test(value) || !/\d/.test(value)) {
        return null;
    }
    return Number(value.replaceAll(",", ""));
}

/** Whole cents, or null when the text is not an amount of money. */
export function parseCents(text: string): number | null {
    return toWhole(parseDecimal(text.trim().replace(/^\$\s*/, "")), 100);
}

/** The size in the unit the server stores, or null when it is not a whole number of them. */
export function parseSize(text: string, unit: SizeUnit): number | null {
    return toWhole(parseDecimal(text), sizeUnits[unit].factor);
}

function toWhole(value: number | null, factor: number): number | null {
    if (value === null) {
        return null;
    }
    const scaled = value * factor;
    const whole = Math.round(scaled);
    return Math.abs(scaled - whole) < 1e-6 ? whole : null;
}

/** 1340 g reads better as 1.34 kg. */
export function splitSize(size: number, unit: ProductUnit): { amount: string; unit: SizeUnit } {
    const larger = priceUnits[unit];
    const { factor } = sizeUnits[larger];
    return size >= factor
        ? { amount: String(size / factor), unit: larger }
        : { amount: String(size), unit };
}

/** "2 × 1.5 L", or "1.5 L" for a single package. */
export function formatSize(item: { packages: number; size: number; unit: ProductUnit }): string {
    const { amount, unit } = splitSize(item.size, item.unit);
    const size = `${amount} ${sizeUnits[unit].label}`;
    return item.packages === 1 ? size : `${item.packages} × ${size}`;
}

/** Cents per kg, L or piece: the number that makes packages comparable. */
export function unitPrice(
    item: { packages: number; size: number; total_cents: number },
    unit: ProductUnit,
): number {
    return (item.total_cents * sizeUnits[priceUnits[unit]].factor) / (item.packages * item.size);
}

/** What an amount costs at a price per kg, L or piece. */
export function estimateCents(
    item: { packages: number; size: number; unit: ProductUnit },
    unitCents: number,
): number {
    return Math.round((unitCents * item.packages * item.size) / sizeUnits[priceUnits[item.unit]].factor);
}

/** "por L" */
export function perUnitLabel(unit: ProductUnit): string {
    return `por ${sizeUnits[priceUnits[unit]].label}`;
}

/** "$26.00 por L" */
export function formatUnitPrice(item: {
    packages: number;
    size: number;
    total_cents: number;
    unit: ProductUnit;
}): string {
    return `${formatMoney(unitPrice(item, item.unit))} ${perUnitLabel(item.unit)}`;
}

/** Same rule as market_name_key in the database: case, accents and spaces do not count. */
export function nameKey(name: string): string {
    return name
        .normalize("NFC")
        .toLowerCase()
        .trim()
        .replace(/\s+/g, " ")
        .replace(/[áéíóúü]/g, (letter) => letter.normalize("NFD").charAt(0));
}

/** First and last day of the month that holds a date. */
export function monthRange(date: string): { from: string; to: string } {
    const from = `${date.slice(0, 7)}-01`;
    return { from, to: addDays(shiftMonth(from, 1), -1) };
}

/** A version 4 UUID. crypto.randomUUID is missing when the app is opened without HTTPS. */
export function newId(): string {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6]! & 0x0f) | 0x40;
    bytes[8] = (bytes[8]! & 0x3f) | 0x80;
    const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
    return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
}
