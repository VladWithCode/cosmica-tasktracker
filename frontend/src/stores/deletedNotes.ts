import { create } from "zustand";

interface DeletedNotesState {
    /** Notes hidden from every list while their deletion can still be undone. */
    ids: ReadonlySet<string>;
    hide: (id: string) => void;
    restore: (id: string) => void;
}

export const useDeletedNotesStore = create<DeletedNotesState>((set) => ({
    ids: new Set(),
    hide: (id) => set(({ ids }) => ({ ids: new Set(ids).add(id) })),
    restore: (id) =>
        set(({ ids }) => ({ ids: new Set([...ids].filter((other) => other !== id)) })),
}));
