import { toast } from "sonner";
import { useHiddenItemsStore } from "@/stores/hiddenItems";

interface Removal {
    id: string;
    message: string;
    errorMessage: string;
    send: () => Promise<void>;
}

const pendingRemovals = new Map<string, () => Promise<void>>();

/**
 * Hides the item at once and sends the removal only when the "Deshacer"
 * message closes, because the server cannot restore a removed item.
 */
export function removeWithUndo({ id, message, errorMessage, send }: Removal) {
    const { hide, restore } = useHiddenItemsStore.getState();

    const commit = async () => {
        if (!pendingRemovals.delete(id)) {
            return;
        }
        try {
            await send();
        } catch (error) {
            restore(id);
            toast.error(error instanceof Error ? error.message : errorMessage);
        }
    };
    const undo = () => {
        if (pendingRemovals.delete(id)) {
            restore(id);
        }
    };

    hide(id);
    pendingRemovals.set(id, commit);
    toast.success(message, {
        id,
        duration: 5000,
        action: { label: "Deshacer", onClick: undo },
        onAutoClose: () => void commit(),
        onDismiss: () => void commit(),
    });
}

/** Sends the removals that are still waiting, before the app closes or the session ends. */
export async function sendPendingRemovals() {
    await Promise.all(
        [...pendingRemovals].map(([id, commit]) => {
            toast.dismiss(id);
            return commit();
        }),
    );
}
