import { mutationOptions, queryOptions } from "@tanstack/react-query";
import { toast } from "sonner";
import {
    createNote,
    deleteNote,
    getNote,
    getNotes,
    getNotesHistory,
    updateNote,
} from "@/services/notes";
import { useDeletedNotesStore } from "@/stores/deletedNotes";
import type { Note } from "@/types/note";
import { queryClient } from "./queryClient";

export const NotesQueryKeys = {
    all: () => ["notes"] as const,
    listing: () => [...NotesQueryKeys.all(), "listing"] as const,
    byDate: (date: string) => [...NotesQueryKeys.listing(), "date", date] as const,
    detail: (id: string) => [...NotesQueryKeys.all(), "detail", id] as const,
    history: () => [...NotesQueryKeys.all(), "history"] as const,
};

export function getNotesOpts(date: string) {
    return queryOptions({
        queryKey: NotesQueryKeys.byDate(date),
        queryFn: () => getNotes(date),
        staleTime: 60_000,
    });
}

export function getNotesHistoryOpts(range: { from: string; to: string }) {
    return queryOptions({
        queryKey: [...NotesQueryKeys.history(), range.from, range.to] as const,
        queryFn: () => getNotesHistory(range),
        staleTime: 60_000,
    });
}

export function getNoteOpts(id: string) {
    return queryOptions({
        queryKey: NotesQueryKeys.detail(id),
        queryFn: () => getNote(id),
        initialData: () => findCachedNote(id) ?? undefined,
        staleTime: 30_000,
    });
}

/** Look up a note in any cached listing query. Returns null if not cached. */
export function findCachedNote(noteId: string): Note | null {
    const entries = queryClient.getQueriesData<Note[]>({ queryKey: NotesQueryKeys.listing() });
    for (const [, notes] of entries) {
        if (!notes) continue;
        const found = notes.find((n) => n.id === noteId);
        if (found) return found;
    }
    return null;
}

/** Lists and the per-day counts of the calendar change together. */
function invalidateNotes() {
    return queryClient.invalidateQueries({ queryKey: NotesQueryKeys.all() });
}

export const createNoteMutationOpts = mutationOptions({
    mutationFn: (content: string) => createNote(content),
    onSuccess: () => void invalidateNotes(),
});

export const updateNoteMutationOpts = mutationOptions({
    mutationFn: ({ id, content }: { id: string; content: string }) => updateNote(id, content),
    onSuccess: () => void invalidateNotes(),
});

/**
 * Hides the note at once and deletes it on the server only when the "Deshacer"
 * message closes, because the server cannot restore a deleted note.
 */
export function deleteNoteWithUndo(id: string) {
    const { hide, restore } = useDeletedNotesStore.getState();

    const deleteForGood = async () => {
        try {
            await deleteNote(id);
            void invalidateNotes();
        } catch (error) {
            restore(id);
            toast.error(error instanceof Error ? error.message : "No se pudo eliminar la entrada.");
        }
    };

    hide(id);
    toast.success("Entrada eliminada.", {
        duration: 5000,
        action: { label: "Deshacer", onClick: () => restore(id) },
        onAutoClose: () => void deleteForGood(),
        onDismiss: () => void deleteForGood(),
    });
}
