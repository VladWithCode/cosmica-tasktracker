import { CircleX } from "lucide-react";

/** An error that belongs to the whole form. */
export function FormError({ message }: { message?: string }) {
    if (!message) {
        return null;
    }
    return (
        <p
            className="flex items-start gap-2 rounded-sm border border-destructive/60 bg-destructive/10 px-3 py-2 text-sm font-semibold text-destructive"
            role="alert"
        >
            <CircleX aria-hidden className="mt-0.5 size-4 shrink-0" />
            {message}
        </p>
    );
}
