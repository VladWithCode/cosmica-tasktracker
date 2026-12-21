import { Link } from "@tanstack/react-router";
import { SquarePen, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatClock } from "@/lib/date";
import { deleteNoteWithUndo } from "@/queries/notes";
import type { Note } from "@/types/note";

export function NoteCard({ note }: { note: Note }) {
    const isEdited = Date.parse(note.updated_at) - Date.parse(note.created_at) > 1000;

    return (
        <article className="rounded-sm border border-primary/25 bg-card p-4">
            <p className="whitespace-pre-wrap break-words text-base text-foreground">{note.content}</p>
            <div className="mt-2 flex items-center justify-between gap-3">
                <p className="text-sm tabular-nums text-muted-foreground">
                    <time dateTime={note.created_at}>{formatClock(new Date(note.created_at))}</time>
                    {isEdited ? " · editada" : null}
                </p>
                <div className="flex items-center gap-1">
                    <Button asChild className="size-11" size="icon" variant="ghost">
                        <Link aria-label="Editar entrada" params={{ id: note.id }} to="/notes/$id/edit">
                            <SquarePen aria-hidden />
                        </Link>
                    </Button>
                    <Button
                        aria-label="Eliminar entrada"
                        className="size-11 hover:text-destructive"
                        onClick={() => deleteNoteWithUndo(note.id)}
                        size="icon"
                        type="button"
                        variant="ghost"
                    >
                        <Trash2 aria-hidden />
                    </Button>
                </div>
            </div>
        </article>
    );
}
