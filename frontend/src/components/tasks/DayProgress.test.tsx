import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { toast } from "sonner";
import { DayProgress } from "./DayProgress";
import { feedItem } from "@/lib/testing";
import type { TaskStatus } from "@/types/task";

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

const dayOf = (...statuses: TaskStatus[]) =>
    statuses.map((status_level, index) => feedItem({ id: String(index), status_level }));

describe("<DayProgress />", () => {
    it("renders nothing without tasks", () => {
        const { container } = render(<DayProgress tasks={[]} />);
        expect(container.firstChild).toBeNull();
    });

    it("shows completed count, percentage and every other status", () => {
        render(
            <DayProgress
                tasks={dayOf(
                    "completed",
                    "completed",
                    "completed",
                    "pending",
                    "in_progress",
                    "skipped",
                    "failed",
                    "dismissed",
                )}
            />,
        );

        expect(screen.getByText("3")).toBeTruthy();
        expect(screen.getByText("/8")).toBeTruthy();
        expect(screen.getByText("37.5%")).toBeTruthy();
        expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("37.5");
        for (const label of ["1 pendientes", "1 en curso", "1 omitidas", "1 fallidas", "1 descartadas"]) {
            expect(screen.getByText(label)).toBeTruthy();
        }
    });

    it("counts required tasks apart", () => {
        render(
            <DayProgress
                tasks={[
                    feedItem({ id: "a", is_required: true, status_level: "completed" }),
                    feedItem({ id: "b", is_required: true }),
                    feedItem({ id: "c" }),
                ]}
            />,
        );
        expect(screen.getByText("Obligatorias 1/2")).toBeTruthy();
    });

    it("announces a cleared day only when the last task gets completed", () => {
        const success = vi.spyOn(toast, "success").mockReturnValue(1);
        const { rerender, unmount } = render(<DayProgress tasks={dayOf("completed", "pending")} />);
        rerender(<DayProgress tasks={dayOf("completed", "completed")} />);
        expect(success).toHaveBeenCalledTimes(1);

        unmount();
        render(<DayProgress tasks={dayOf("completed")} />);
        expect(success).toHaveBeenCalledTimes(1);
    });
});
