import { beforeEach, describe, expect, it, vi } from "vitest";
import { useHiddenItemsStore } from "@/stores/hiddenItems";
import { removeWithUndo, sendPendingRemovals } from "./removeWithUndo";

const toasts = vi.hoisted(() => ({
    options: [] as Array<{ action: { onClick: () => void }; onAutoClose: () => void }>,
    error: vi.fn(),
}));

vi.mock("sonner", () => ({
    toast: {
        success: (_: string, options: (typeof toasts.options)[number]) => toasts.options.push(options),
        error: toasts.error,
        dismiss: vi.fn(),
    },
}));

const isHidden = (id: string) => useHiddenItemsStore.getState().ids.has(id);

function remove(id: string, send = vi.fn(() => Promise.resolve())) {
    removeWithUndo({ id, message: "Eliminada.", errorMessage: "No se pudo.", send });
    return { send, toast: toasts.options.at(-1)! };
}

describe("removeWithUndo", () => {
    beforeEach(() => toasts.error.mockClear());

    it("hides the item and sends the removal when the message closes", () => {
        const { send, toast } = remove("a");
        expect(isHidden("a")).toBe(true);
        expect(send).not.toHaveBeenCalled();
        toast.onAutoClose();
        expect(send).toHaveBeenCalledOnce();
    });

    it("never sends an undone removal", async () => {
        const { send, toast } = remove("b");
        toast.action.onClick();
        toast.onAutoClose();
        await sendPendingRemovals();
        expect(isHidden("b")).toBe(false);
        expect(send).not.toHaveBeenCalled();
    });

    it("sends waiting removals once when the session ends", async () => {
        const { send, toast } = remove("c");
        await sendPendingRemovals();
        toast.onAutoClose();
        expect(send).toHaveBeenCalledOnce();
    });

    it("shows the item again when the server refuses", async () => {
        remove("d", vi.fn(() => Promise.reject(new Error("Sin permiso"))));
        await sendPendingRemovals();
        expect(isHidden("d")).toBe(false);
        expect(toasts.error).toHaveBeenCalledWith("Sin permiso");
    });
});
