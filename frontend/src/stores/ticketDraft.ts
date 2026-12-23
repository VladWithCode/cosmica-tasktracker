import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { TicketFormValues } from "@/lib/schemas/ticketForm";

export interface TicketDraft {
    /** Also the ID of the ticket, so sending it twice saves it once. */
    id: string;
    userId: string;
    values: TicketFormValues;
}

interface TicketDraftState {
    draft: TicketDraft | null;
    setDraft: (draft: TicketDraft | null) => void;
}

/**
 * The new ticket being written. It stays on the device until it is saved,
 * because stores often have no signal and the app may close halfway.
 */
export const useTicketDraftStore = create<TicketDraftState>()(
    persist(
        (set) => ({
            draft: null,
            setDraft: (draft) => set({ draft }),
        }),
        { name: "ticket-draft", version: 1, partialize: ({ draft }) => ({ draft }) },
    ),
);
