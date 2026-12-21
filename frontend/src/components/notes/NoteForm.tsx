import { useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";
import { Field } from "@/components/system/Field";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

interface NoteFormProps {
    initialContent?: string;
    submitLabel: string;
    pending: boolean;
    error: string | undefined;
    onCancel: () => void;
    onSubmit: (content: string) => void;
}

export function NoteForm({
    initialContent = "",
    submitLabel,
    pending,
    error,
    onCancel,
    onSubmit,
}: NoteFormProps) {
    const [content, setContent] = useState(initialContent);
    const trimmed = content.trim();
    const canSubmit = trimmed.length > 0 && !pending;

    const submit = (event: FormEvent) => {
        event.preventDefault();
        if (canSubmit) {
            onSubmit(trimmed);
        }
    };

    return (
        <form className="space-y-4" onSubmit={submit}>
            <Field error={error} label="¿Qué quieres anotar?">
                {(input) => (
                    <Textarea
                        {...input}
                        autoFocus
                        className="min-h-40 rounded-sm"
                        onChange={(event) => setContent(event.target.value)}
                        value={content}
                    />
                )}
            </Field>
            <div className="flex flex-wrap justify-end gap-2">
                <Button onClick={onCancel} size="touch" type="button" variant="outline">
                    Cancelar
                </Button>
                <Button disabled={!canSubmit} size="touch" type="submit">
                    {pending ? <Loader2 aria-hidden className="animate-spin" /> : null}
                    {submitLabel}
                </Button>
            </div>
        </form>
    );
}
