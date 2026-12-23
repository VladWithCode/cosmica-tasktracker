import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { SquarePen, Trash2 } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { SystemError } from "@/components/system/SystemError";
import { SystemWindow } from "@/components/system/SystemWindow";
import { Button } from "@/components/ui/button";
import { useGoBack } from "@/hooks/useGoBack";
import { formatClock, formatDayLong, toDateString } from "@/lib/date";
import { isNoteEdited } from "@/lib/notes";
import { deleteNoteWithUndo, getNoteOpts } from "@/queries/notes";
import type { Note } from "@/types/note";

export const Route = createFileRoute("/notes/$id/")({
    component: NoteRoute,
});

function NoteRoute() {
    const { id } = Route.useParams();
    const { data: note, error, isError, refetch } = useQuery(getNoteOpts(id));

    return (
        <AppShell showBackButton title="Bitácora">
            <main className="mx-auto min-h-full max-w-3xl px-4 pb-28 pt-6 sm:px-6">
                {note ? (
                    <NoteReader note={note} />
                ) : isError ? (
                    <SystemError message={error.message} onRetry={() => void refetch()} />
                ) : (
                    <div
                        aria-label="Cargando datos del Sistema"
                        className="h-80 animate-pulse rounded-sm border border-primary/25 bg-card"
                        role="status"
                    />
                )}
            </main>
        </AppShell>
    );
}

function NoteReader({ note }: { note: Note }) {
    const goBack = useGoBack("/notes");
    const createdAt = new Date(note.created_at);

    const remove = () => {
        deleteNoteWithUndo(note.id);
        goBack();
    };

    return (
        <SystemWindow
            glow="md"
            subtitle={`${formatDayLong(toDateString(createdAt))} · ${formatClock(createdAt)}${isNoteEdited(note) ? " · editada" : ""}`}
            title="Entrada"
        >
            {note.title ? (
                <h3 className="mb-3 break-words text-lg font-semibold text-foreground">{note.title}</h3>
            ) : null}
            <p className="whitespace-pre-wrap break-words text-base leading-relaxed text-foreground">
                {note.content}
            </p>
            <div className="mt-6 flex flex-wrap justify-end gap-2 border-t border-primary/20 pt-4">
                <Button onClick={remove} size="touch" type="button" variant="outline-destructive">
                    <Trash2 aria-hidden />
                    Eliminar
                </Button>
                <Button asChild size="touch" variant="outline">
                    <Link params={{ id: note.id }} to="/notes/$id/edit">
                        <SquarePen aria-hidden />
                        Editar
                    </Link>
                </Button>
            </div>
        </SystemWindow>
    );
}
