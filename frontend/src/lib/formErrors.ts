import type { FieldValues, Path, UseFormReturn } from "react-hook-form";
import { ApiError } from "@/lib/api";

/**
 * Puts the errors of the server next to their fields. `codes` says which field
 * an error code such as `email_taken` belongs to. An error of no field goes to
 * the form itself, as `errors.root`.
 */
export function setServerErrors<T extends FieldValues>(
    form: UseFormReturn<T>,
    error: Error,
    codes: Record<string, Path<T>> = {},
) {
    const messages: Array<[string, string]> = [];
    if (error instanceof ApiError) {
        messages.push(...Object.entries(error.fields).filter(([field]) => field in form.getValues()));
        const field = error.code ? codes[error.code] : undefined;
        if (field) {
            messages.push([field, error.message]);
        }
    }

    if (messages.length === 0) {
        form.setError("root", { message: error.message });
    }
    messages.forEach(([field, message], index) =>
        form.setError(field as Path<T>, { message }, { shouldFocus: index === 0 }),
    );
}
