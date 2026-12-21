import { useEffect, useRef, useState } from "react";
import { Field } from "@/components/system/Field";
import { Textarea } from "@/components/ui/textarea";
import { useUpdateTask } from "@/queries/tasks";

interface TaskNotesProps {
    taskId: string;
    notes: string;
    canEdit: boolean;
}

export function TaskNotes({ taskId, notes, canEdit }: TaskNotesProps) {
    const { mutateAsync, isPending, isError } = useUpdateTask(taskId);
    const [draft, setDraft] = useState<string | null>(null);
    const [wasSaved, setWasSaved] = useState(false);
    const inputRef = useRef<HTMLTextAreaElement>(null);

    useEffect(() => {
        if (window.location.hash === "#notas") {
            inputRef.current?.scrollIntoView({ block: "center" });
            inputRef.current?.focus();
        }
    }, []);

    // The draft stays until the server has it, so a failed save loses nothing.
    const save = () => {
        if (draft === null || draft.trim() === notes) {
            setDraft(null);
            return;
        }
        mutateAsync({ notes: draft.trim() }).then(
            () => {
                setDraft((current) => (current === draft ? null : current));
                setWasSaved(true);
            },
            () => undefined,
        );
    };

    return (
        <Field
            error={isError ? "No se guardó. Toca el campo y sal de él para reintentar." : undefined}
            hint={noteHint({ canEdit, isPending, wasSaved: wasSaved && draft === null })}
            label="Notas de este día"
        >
            {(control) => (
                <Textarea
                    {...control}
                    className="min-h-24 rounded-sm"
                    disabled={!canEdit}
                    maxLength={1000}
                    onBlur={save}
                    onChange={(event) => setDraft(event.target.value)}
                    ref={inputRef}
                    value={draft ?? notes}
                />
            )}
        </Field>
    );
}

function noteHint({
    canEdit,
    isPending,
    wasSaved,
}: {
    canEdit: boolean;
    isPending: boolean;
    wasSaved: boolean;
}) {
    if (!canEdit) {
        return undefined;
    }
    if (isPending) {
        return "Guardando…";
    }
    return wasSaved ? "Guardada." : "Se guarda al salir del campo.";
}
