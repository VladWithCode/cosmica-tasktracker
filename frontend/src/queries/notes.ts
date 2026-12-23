import { mutationOptions, queryOptions } from "@tanstack/react-query";
import { toast } from "sonner";
import {
    createNote,
    deleteNote,
    downloadNotes,
    getNote,
    getNotes,
    getNotesHistory,
    updateNote,
} from "@/services/notes";
import { removeWithUndo } from "@/lib/removeWithUndo";
import { saveFile } from "@/lib/saveFile";
import type { Note, NoteInput } from "@/types/note";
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
    mutationFn: (input: NoteInput) => createNote(input),
    onSuccess: () => void invalidateNotes(),
});

export const updateNoteMutationOpts = mutationOptions({
    mutationFn: ({ id, input }: { id: string; input: NoteInput }) => updateNote(id, input),
    onSuccess: (note) => {
        queryClient.setQueryData(NotesQueryKeys.detail(note.id), note);
        void invalidateNotes();
    },
});

export const exportNotesMutationOpts = mutationOptions({
    mutationFn: (range: { from: string; to: string } | null) => downloadNotes(range),
    onSuccess: (file) => {
        saveFile(file);
        toast.success("Notas exportadas.");
    },
});

export function deleteNoteWithUndo(id: string) {
    removeWithUndo({
        id,
        message: "Entrada eliminada.",
        errorMessage: "No se pudo eliminar la entrada.",
        send: async () => {
            await deleteNote(id);
            void invalidateNotes();
        },
    });
}
