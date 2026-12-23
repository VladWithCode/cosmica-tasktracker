import { apiDownload } from "@/lib/api";
import { apiFetch } from "@/lib/apiFetch";
import type { ApiResponse } from "@/types/api";
import { getApiError } from "@/types/api";
import type { Note, NoteHistoryRange, NoteInput } from "@/types/note";

interface NoteData {
    note: Note;
}

interface NotesListData {
    notes: Note[];
    date: string;
}

export async function getNotes(date: string): Promise<Note[]> {
    const response = await apiFetch(`/api/v1/notes?date=${encodeURIComponent(date)}`, {
        credentials: "include",
    });
    const data = (await response.json()) as ApiResponse<NotesListData>;
    if (!response.ok) {
        throw new Error(getApiError(data, "Error al obtener notas"));
    }
    return data.data?.notes ?? [];
}

export async function getNotesHistory(range: { from: string; to: string }): Promise<NoteHistoryRange> {
    const query = new URLSearchParams({ from: range.from, to: range.to });
    const response = await apiFetch(`/api/v1/notes/history?${query.toString()}`, {
        credentials: "include",
    });
    const data = (await response.json()) as ApiResponse<{ history: NoteHistoryRange }>;
    if (!response.ok) {
        throw new Error(getApiError(data, "Error al obtener historial de notas"));
    }
    return data.data?.history ?? { from: range.from, to: range.to, days: [] };
}

/** A zip of text files, with the notes of every day when there is no range. */
export function downloadNotes(range: { from: string; to: string } | null): Promise<File> {
    const query = range ? `?${new URLSearchParams(range).toString()}` : "";
    return apiDownload(`/api/v1/notes/export${query}`, { fallback: "No se pudieron exportar las notas." });
}

export async function getNote(id: string): Promise<Note> {
    const response = await apiFetch(`/api/v1/notes/${id}`, { credentials: "include" });
    const data = (await response.json()) as ApiResponse<NoteData>;
    if (!response.ok) {
        throw new Error(getApiError(data, "Error al obtener nota"));
    }
    if (!data.data?.note) {
        throw new Error("La respuesta no incluyó la nota");
    }
    return data.data.note;
}

export async function createNote(input: NoteInput): Promise<Note> {
    const response = await apiFetch("/api/v1/notes", {
        body: JSON.stringify(input),
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        method: "POST",
    });
    const data = (await response.json()) as ApiResponse<NoteData>;
    if (!response.ok) {
        throw new Error(getApiError(data, "Error al crear nota"));
    }
    if (!data.data?.note) {
        throw new Error("La respuesta no incluyó la nota");
    }
    return data.data.note;
}

export async function updateNote(id: string, input: NoteInput): Promise<Note> {
    const response = await apiFetch(`/api/v1/notes/${id}`, {
        body: JSON.stringify(input),
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        method: "PUT",
    });
    const data = (await response.json()) as ApiResponse<NoteData>;
    if (!response.ok) {
        throw new Error(getApiError(data, "Error al actualizar nota"));
    }
    if (!data.data?.note) {
        throw new Error("La respuesta no incluyó la nota");
    }
    return data.data.note;
}

export async function deleteNote(id: string): Promise<void> {
    const response = await apiFetch(`/api/v1/notes/${id}`, {
        credentials: "include",
        method: "DELETE",
    });
    if (!response.ok) {
        const data = (await response.json().catch(() => null)) as ApiResponse<unknown> | null;
        throw new Error(getApiError(data ?? ({} as ApiResponse<unknown>), "Error al eliminar nota"));
    }
}
