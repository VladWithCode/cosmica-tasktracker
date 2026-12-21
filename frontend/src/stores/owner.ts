import { create } from "zustand";

interface OwnerState {
    /** Ally whose tasks are in view. `null` means the signed-in user. */
    ownerId: string | null;
    setOwner: (ownerId: string | null) => void;
}

export const useOwnerStore = create<OwnerState>((set) => ({
    ownerId: null,
    setOwner: (ownerId) => set({ ownerId }),
}));
