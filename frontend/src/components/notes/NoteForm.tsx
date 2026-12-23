import { useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";
import { Field, fieldClass } from "@/components/system/Field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { NoteInput } from "@/types/note";

interface NoteFormProps {
    initial?: NoteInput;
    submitLabel: string;
    pending: boolean;
    error: string | undefined;
    onCancel: () => void;
    onSubmit: (input: NoteInput) => void;
}

export function NoteForm({
    initial = { title: "", content: "" },
    submitLabel,
    pending,
    error,
    onCancel,
    onSubmit,
}: NoteFormProps) {
    const [title, setTitle] = useState(initial.title);
    const [content, setContent] = useState(initial.content);
    const trimmed = content.trim();
    const canSubmit = trimmed.length > 0 && !pending;

    const submit = (event: FormEvent) => {
        event.preventDefault();
        if (canSubmit) {
            onSubmit({ title: title.trim(), content: trimmed });
        }
    };

    return (
        <form className="space-y-4" onSubmit={submit}>
            <Field label="Título (opcional)">
                {(input) => (
                    <Input
                        {...input}
                        autoComplete="off"
                        className={fieldClass}
                        maxLength={120}
                        onChange={(event) => setTitle(event.target.value)}
                        value={title}
                    />
                )}
            </Field>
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
