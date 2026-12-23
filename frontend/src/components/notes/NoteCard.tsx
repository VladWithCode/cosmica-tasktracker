import { Link } from "@tanstack/react-router";
import { SquarePen, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatClock } from "@/lib/date";
import { isNoteEdited } from "@/lib/notes";
import { deleteNoteWithUndo } from "@/queries/notes";
import type { Note } from "@/types/note";

export function NoteCard({ note }: { note: Note }) {
    const time = formatClock(new Date(note.created_at));

    return (
        <article className="relative rounded-sm border border-primary/25 bg-card p-4 transition-colors duration-150 hover:border-primary/50">
            {note.title ? (
                <h3 className="mb-1 break-words text-base font-semibold text-foreground">{note.title}</h3>
            ) : null}
            <p className="line-clamp-6 whitespace-pre-wrap break-words text-base text-foreground">{note.content}</p>
            <div className="mt-2 flex items-center justify-between gap-3">
                <p className="text-sm tabular-nums text-muted-foreground">
                    <Link
                        aria-label={`Leer entrada de las ${time}`}
                        className="outline-none after:absolute after:inset-0 after:rounded-sm focus-visible:after:ring-[3px] focus-visible:after:ring-ring/50"
                        params={{ id: note.id }}
                        to="/notes/$id"
                    >
                        <time dateTime={note.created_at}>{time}</time>
                    </Link>
                    {isNoteEdited(note) ? " · editada" : null}
                </p>
                <div className="relative z-10 flex items-center gap-1">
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
