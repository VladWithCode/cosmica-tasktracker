import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { Controller, useForm, useWatch } from "react-hook-form";
import { ChoiceGroup, Field, fieldClass } from "@/components/system/Field";
import { FormError } from "@/components/system/FormError";
import { SubmitButton } from "@/components/system/SubmitButton";
import { SystemDialog } from "@/components/system/SystemDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { todayDateString } from "@/lib/date";
import {
    emptyNotesExport,
    notesExportSchema,
    toExportRange,
    type NotesExportValues,
} from "@/lib/schemas/notesExport";
import { exportNotesMutationOpts } from "@/queries/notes";

const scopeOptions = [
    { value: "all", label: "Todas" },
    { value: "today", label: "Hoy" },
    { value: "range", label: "Rango" },
] as const;

interface ExportNotesDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
}

export function ExportNotesDialog({ open, onOpenChange }: ExportNotesDialogProps) {
    return (
        <SystemDialog
            description="Un archivo de texto por nota, en carpetas por día, dentro de un .zip."
            onOpenChange={onOpenChange}
            open={open}
            title="Exportar notas"
        >
            <ExportNotesForm onClose={() => onOpenChange(false)} />
        </SystemDialog>
    );
}

function ExportNotesForm({ onClose }: { onClose: () => void }) {
    const exportNotes = useMutation(exportNotesMutationOpts);
    const {
        control,
        formState: { errors },
        handleSubmit,
        register,
    } = useForm<NotesExportValues>({
        defaultValues: emptyNotesExport(),
        resolver: zodResolver(notesExportSchema),
    });
    const scope = useWatch({ control, name: "scope" });
    const today = todayDateString();

    return (
        <form
            className="space-y-4"
            noValidate
            onChange={() => exportNotes.reset()}
            onSubmit={handleSubmit((values) =>
                exportNotes.mutate(toExportRange(values), { onSuccess: onClose }),
            )}
        >
            <Controller
                control={control}
                name="scope"
                render={({ field }) => (
                    <ChoiceGroup
                        className="grid-cols-1 sm:grid-cols-3"
                        label="Qué notas"
                        onChange={(next) => {
                            // Its answer was about the previous choice.
                            exportNotes.reset();
                            field.onChange(next);
                        }}
                        options={scopeOptions}
                        value={field.value}
                    />
                )}
            />
            {scope === "range" ? (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Field error={errors.from?.message} label="Desde">
                        {(input) => (
                            <Input {...input} {...register("from")} className={fieldClass} max={today} type="date" />
                        )}
                    </Field>
                    <Field error={errors.to?.message} label="Hasta">
                        {(input) => (
                            <Input {...input} {...register("to")} className={fieldClass} max={today} type="date" />
                        )}
                    </Field>
                </div>
            ) : null}
            <FormError message={exportNotes.error?.message} />
            <div className="flex flex-wrap justify-end gap-2">
                <Button onClick={onClose} size="touch" type="button" variant="outline">
                    Cancelar
                </Button>
                <SubmitButton pending={exportNotes.isPending}>Exportar</SubmitButton>
            </div>
        </form>
    );
}
