import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { AppShell } from "@/components/layout/AppShell";
import { NoteForm } from "@/components/notes/NoteForm";
import { SystemError } from "@/components/system/SystemError";
import { SystemWindow } from "@/components/system/SystemWindow";
import { getNoteOpts, updateNoteMutationOpts } from "@/queries/notes";

export const Route = createFileRoute("/notes/$id/edit")({
    component: NoteEditRoute,
});

function NoteEditRoute() {
    const router = useRouter();
    const { id } = Route.useParams();
    const { data: note, error, isError, refetch } = useQuery(getNoteOpts(id));
    const updateNote = useMutation(updateNoteMutationOpts);

    const leave = () => {
        if (window.history.length > 1) {
            router.history.back();
        } else {
            void router.navigate({ to: "/notes" });
        }
    };

    return (
        <AppShell showBackButton title="Editar entrada">
            <main className="mx-auto min-h-full max-w-3xl px-4 pb-28 pt-6 sm:px-6">
                {note ? (
                    <SystemWindow glow="md" subtitle="La fecha de la nota no cambia" title="Editar entrada">
                        <NoteForm
                            error={updateNote.error?.message}
                            initialContent={note.content}
                            onCancel={leave}
                            onSubmit={(content) =>
                                updateNote.mutate(
                                    { id, content },
                                    {
                                        onSuccess: () => {
                                            toast.success("Entrada actualizada.");
                                            leave();
                                        },
                                    },
                                )
                            }
                            pending={updateNote.isPending}
                            submitLabel="Guardar cambios"
                        />
                    </SystemWindow>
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
