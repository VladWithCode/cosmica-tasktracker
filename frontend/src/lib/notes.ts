import type { Note } from "@/types/note";

/** The server writes both times on creation, so a small difference is not an edit. */
export function isNoteEdited(note: Note): boolean {
    return Date.parse(note.updated_at) - Date.parse(note.created_at) > 1000;
}
