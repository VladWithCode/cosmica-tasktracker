import { create } from "zustand";

interface HiddenItemsState {
    /** Ids hidden from every list while their removal can still be undone. */
    ids: ReadonlySet<string>;
    hide: (id: string) => void;
    restore: (id: string) => void;
}

export const useHiddenItemsStore = create<HiddenItemsState>((set) => ({
    ids: new Set(),
    hide: (id) => set(({ ids }) => ({ ids: new Set(ids).add(id) })),
    restore: (id) =>
        set(({ ids }) => ({ ids: new Set([...ids].filter((other) => other !== id)) })),
}));
