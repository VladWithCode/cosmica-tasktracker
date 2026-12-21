import { describe, expect, it } from "vitest";
import { daysOfRange, hasManyDismissals, heatStep } from "./stats";

describe("stats", () => {
    it("ends every range today and starts three months on a Monday", () => {
        expect(daysOfRange("7-dias", "2026-11-04")).toEqual({ from: "2026-10-29", to: "2026-11-04" });
        expect(daysOfRange("30-dias", "2026-11-04")).toEqual({ from: "2026-10-06", to: "2026-11-04" });
        expect(daysOfRange("3-meses", "2026-11-04")).toEqual({ from: "2026-08-10", to: "2026-11-04" });
    });

    it("advises only past both limits", () => {
        expect(hasManyDismissals({ dismissed: 2, dismissal_rate: 100 })).toBe(false);
        expect(hasManyDismissals({ dismissed: 3, dismissal_rate: 19.9 })).toBe(false);
        expect(hasManyDismissals({ dismissed: 3, dismissal_rate: 20 })).toBe(true);
    });

    it("grades days by completion", () => {
        expect([heatStep(0, 0), heatStep(0, 3), heatStep(20, 5), heatStep(50, 4), heatStep(80, 5), heatStep(100, 2)]).toEqual([0, 1, 2, 3, 4, 5]);
    });
});
