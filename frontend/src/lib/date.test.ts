import { afterEach, describe, expect, it, vi } from "vitest";
import {
    addDays,
    currentMinutes,
    formatMonth,
    isValidDateString,
    parseDateString,
    shiftMonth,
    toDateString,
    todayDateString,
    weekDays,
} from "./date";

describe("toDateString", () => {
    it("pads month and day", () => {
        expect(toDateString(new Date(2026, 0, 5))).toBe("2026-01-05");
    });

    it("uses local calendar fields, not UTC", () => {
        // 23:30 local on the 26th stays the 26th even when UTC has rolled over.
        expect(toDateString(new Date(2026, 7, 26, 23, 30))).toBe("2026-08-26");
    });

    it("round-trips through parseDateString", () => {
        expect(toDateString(parseDateString("2026-02-29"))).toBe("2026-03-01");
        expect(toDateString(parseDateString("2026-08-26"))).toBe("2026-08-26");
    });
});

describe("shiftMonth", () => {
    it("keeps the day and crosses years", () => {
        expect(shiftMonth("2026-12-21", 1)).toBe("2027-01-21");
        expect(shiftMonth("2026-01-21", -1)).toBe("2025-12-21");
    });

    it("uses the last day of a shorter month", () => {
        expect(shiftMonth("2026-01-31", 1)).toBe("2026-02-28");
        expect(shiftMonth("2028-03-31", -1)).toBe("2028-02-29");
    });
});

describe("formatMonth", () => {
    it("names the month and year", () => {
        expect(formatMonth("2026-12-21")).toBe("Diciembre 2026");
    });
});

describe("isValidDateString", () => {
    it("accepts a real calendar date", () => {
        expect(isValidDateString("2026-08-26")).toBe(true);
        expect(isValidDateString("2024-02-29")).toBe(true);
    });

    it("rejects non-strings", () => {
        expect(isValidDateString(undefined)).toBe(false);
        expect(isValidDateString(20260826)).toBe(false);
    });

    it("rejects malformed input", () => {
        expect(isValidDateString("2026-8-26")).toBe(false);
        expect(isValidDateString("26-08-2026")).toBe(false);
        expect(isValidDateString("")).toBe(false);
    });

    it("rejects dates that do not exist", () => {
        expect(isValidDateString("2026-02-30")).toBe(false);
        expect(isValidDateString("2026-13-01")).toBe(false);
        expect(isValidDateString("2026-00-10")).toBe(false);
    });
});

describe("addDays", () => {
    it("steps forward and backward", () => {
        expect(addDays("2026-08-26", 1)).toBe("2026-08-27");
        expect(addDays("2026-08-26", -1)).toBe("2026-08-25");
    });

    it("crosses month boundaries", () => {
        expect(addDays("2026-08-31", 1)).toBe("2026-09-01");
        expect(addDays("2026-09-01", -1)).toBe("2026-08-31");
    });

    it("crosses year boundaries", () => {
        expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
        expect(addDays("2027-01-01", -1)).toBe("2026-12-31");
    });

    it("handles leap days", () => {
        expect(addDays("2024-02-28", 1)).toBe("2024-02-29");
        expect(addDays("2026-02-28", 1)).toBe("2026-03-01");
    });
});

describe("server clock", () => {
    afterEach(() => {
        vi.useRealTimers();
    });

    it("reads the day and time in the server's time zone", () => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date("2026-12-22T05:30:00Z"));
        expect(todayDateString()).toBe("2026-12-21");
        expect(currentMinutes()).toBe(23 * 60 + 30);

        vi.setSystemTime(new Date("2026-12-22T06:05:00Z"));
        expect(todayDateString()).toBe("2026-12-22");
        expect(currentMinutes()).toBe(5);
    });
});

describe("weekDays", () => {
    it("runs from Monday to Sunday across months", () => {
        const week = ["2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06"];
        expect(weekDays("2026-11-30")).toEqual(week);
        expect(weekDays("2026-12-06")).toEqual(week);
    });
});
