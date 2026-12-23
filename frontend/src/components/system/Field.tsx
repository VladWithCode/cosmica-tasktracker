import { useId, type ReactNode } from "react";
import * as RadioGroupPrimitive from "@radix-ui/react-radio-group";
import { Check } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

const labelClass = "text-sm font-semibold text-foreground";

export const fieldClass = "h-11 rounded-sm";

export const selectClass =
    "h-11 w-full rounded-sm border border-input bg-card px-3 text-base outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-invalid:border-destructive md:text-sm";

export interface FieldControlProps {
    id: string;
    "aria-describedby": string | undefined;
    "aria-invalid": boolean;
}

interface FieldProps {
    label: string;
    error?: string;
    hint?: string;
    className?: string;
    children: (control: FieldControlProps) => ReactNode;
}

export function Field({ label, error, hint, className, children }: FieldProps) {
    const id = useId();
    const noteId = `${id}-note`;

    return (
        <div className={cn("space-y-1.5", className)}>
            <label className={labelClass} htmlFor={id}>
                {label}
            </label>
            {children({
                id,
                "aria-describedby": error || hint ? noteId : undefined,
                "aria-invalid": Boolean(error),
            })}
            <FieldNote error={error} hint={hint} id={noteId} />
        </div>
    );
}

interface ChoiceGroupProps<T extends string> {
    label: string;
    value: T;
    options: ReadonlyArray<{ value: T; label: string; hint?: string }>;
    error?: string;
    hint?: string;
    className?: string;
    onChange: (value: T) => void;
}

/** One choice out of a few, all visible. */
export function ChoiceGroup<T extends string>({
    label,
    value,
    options,
    error,
    hint,
    className = "grid-cols-2",
    onChange,
}: ChoiceGroupProps<T>) {
    const id = useId();
    const noteId = `${id}-note`;

    return (
        <div className="space-y-1.5">
            <p className={labelClass} id={id}>
                {label}
            </p>
            <RadioGroupPrimitive.Root
                aria-describedby={error || hint ? noteId : undefined}
                aria-labelledby={id}
                className={cn("grid gap-2", className)}
                onValueChange={(next) => onChange(next as T)}
                value={value}
            >
                {options.map((option) => (
                    <RadioGroupPrimitive.Item
                        className="flex min-h-11 items-center justify-between gap-2 rounded-sm border border-primary/25 bg-card px-3 py-2 text-left text-sm font-semibold text-muted-foreground transition-colors duration-150 hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:border-primary data-[state=checked]:bg-secondary data-[state=checked]:text-primary-text"
                        key={option.value}
                        value={option.value}
                    >
                        <span>
                            {option.label}
                            {option.hint ? (
                                <span className="block text-xs font-normal text-muted-foreground">
                                    {option.hint}
                                </span>
                            ) : null}
                        </span>
                        <RadioGroupPrimitive.Indicator>
                            <Check aria-hidden className="size-4" />
                        </RadioGroupPrimitive.Indicator>
                    </RadioGroupPrimitive.Item>
                ))}
            </RadioGroupPrimitive.Root>
            <FieldNote error={error} hint={hint} id={noteId} />
        </div>
    );
}

interface SwitchFieldProps {
    label: string;
    hint: string;
    checked: boolean;
    onChange: (checked: boolean) => void;
}

export function SwitchField({ label, hint, checked, onChange }: SwitchFieldProps) {
    const id = useId();

    return (
        <label
            className="flex min-h-11 cursor-pointer items-center justify-between gap-4 rounded-sm border border-primary/25 px-3 py-2"
            htmlFor={id}
        >
            <span>
                <span className={cn("block", labelClass)}>{label}</span>
                <span className="block text-xs text-muted-foreground" id={`${id}-hint`}>
                    {hint}
                </span>
            </span>
            <Switch
                aria-describedby={`${id}-hint`}
                aria-label={label}
                checked={checked}
                id={id}
                onCheckedChange={onChange}
            />
        </label>
    );
}

export function FieldNote({ id, error, hint }: { id: string; error?: string; hint?: string }) {
    if (!error && !hint) {
        return null;
    }
    return (
        <p
            className={cn("text-xs", error ? "font-semibold text-destructive" : "text-muted-foreground")}
            id={id}
        >
            {error || hint}
        </p>
    );
}

export function FormSection({ title, children }: { title: string; children: ReactNode }) {
    const id = useId();

    return (
        <section aria-labelledby={id} className="space-y-4 border-t border-primary/20 pt-4">
            <h3
                className="text-xs font-bold uppercase tracking-[0.18em] text-primary-text"
                id={id}
            >
                {title}
            </h3>
            {children}
        </section>
    );
}
