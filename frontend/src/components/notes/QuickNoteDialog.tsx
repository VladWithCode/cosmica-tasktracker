import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { NoteForm } from "@/components/notes/NoteForm";
import { SystemDialog } from "@/components/system/SystemDialog";
import { createNoteMutationOpts } from "@/queries/notes";

interface QuickNoteDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    /** Called after a successful save, once the dialog has closed. */
    onCreated?: () => void;
}

/** The server always stamps a new note with the current day. */
export function QuickNoteDialog({ open, onOpenChange, onCreated }: QuickNoteDialogProps) {
    const createNote = useMutation(createNoteMutationOpts);

    const changeOpen = (next: boolean) => {
        createNote.reset();
        onOpenChange(next);
    };

    return (
        <SystemDialog
            description="Se guarda en la bitácora de hoy."
            onOpenChange={changeOpen}
            open={open}
            title="Nueva entrada"
        >
            <NoteForm
                error={createNote.error?.message}
                onCancel={() => changeOpen(false)}
                onSubmit={(content) =>
                    createNote.mutate(content, {
                        onSuccess: () => {
                            toast.success("Entrada guardada.");
                            onOpenChange(false);
                            onCreated?.();
                        },
                    })
                }
                pending={createNote.isPending}
                submitLabel="Guardar entrada"
            />
        </SystemDialog>
    );
}
