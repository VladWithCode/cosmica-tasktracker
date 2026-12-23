import { describe, expect, it } from "vitest";
import {
    formatSize,
    formatUnitPrice,
    monthRange,
    nameKey,
    newId,
    parseCents,
    parseSize,
    splitSize,
} from "./market";

describe("parseCents", () => {
    it.each([
        ["39", 3900],
        ["39.9", 3990],
        [" $1,250.50 ", 125050],
        ["0.07", 7],
        ["1.15", 115],
        [".5", 50],
    ])("reads %s", (text, cents) => expect(parseCents(text)).toBe(cents));

    it.each(["", "abc", "1,5", "12.345", "-3", "1.2.3", ",", "."])("rejects %j", (text) =>
        expect(parseCents(text)).toBeNull(),
    );
});

describe("sizes", () => {
    it("stores whole grams and millilitres", () => {
        expect(parseSize("1.34", "kg")).toBe(1340);
        expect(parseSize("1.5", "l")).toBe(1500);
        expect(parseSize("250", "ml")).toBe(250);
        expect(parseSize("1.5", "piece")).toBeNull();
        expect(parseSize("0.0005", "kg")).toBeNull();
    });

    it("shows the unit that reads best", () => {
        expect(splitSize(1340, "g")).toEqual({ amount: "1.34", unit: "kg" });
        expect(splitSize(250, "ml")).toEqual({ amount: "250", unit: "ml" });
        expect(splitSize(12, "piece")).toEqual({ amount: "12", unit: "piece" });
        expect(formatSize({ packages: 2, size: 1500, unit: "ml" })).toBe("2 × 1.5 L");
        expect(formatSize({ packages: 1, size: 12, unit: "piece" })).toBe("12 pz");
    });

    it("compares packages of different sizes by unit price", () => {
        const small = { packages: 1, size: 1000, total_cents: 2800, unit: "ml" as const };
        const large = { packages: 2, size: 1500, total_cents: 7800, unit: "ml" as const };
        expect(formatUnitPrice(small)).toBe("$28.00 por L");
        expect(formatUnitPrice(large)).toBe("$26.00 por L");
        expect(formatUnitPrice({ packages: 1, size: 30, total_cents: 9000, unit: "piece" })).toBe(
            "$3.00 por pz",
        );
    });
});

it("matches names like the database does", () => {
    expect(nameKey("  Café   OLÉ ")).toBe(nameKey("cafe ole"));
    expect(nameKey("Piñata")).not.toBe(nameKey("Pinata"));
});

it("covers the whole month", () => {
    expect(monthRange("2028-02-10")).toEqual({ from: "2028-02-01", to: "2028-02-29" });
    expect(monthRange("2026-12")).toEqual({ from: "2026-12-01", to: "2026-12-31" });
});

it("makes version 4 UUIDs", () => {
    expect(newId()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(newId()).not.toBe(newId());
});
