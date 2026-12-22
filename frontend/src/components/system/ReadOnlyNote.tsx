import type { ReactNode } from "react";
import { Eye } from "lucide-react";

/** Says why the actions of a screen are missing. */
export function ReadOnlyNote({ children }: { children: ReactNode }) {
    return (
        <p className="flex items-center gap-2 rounded-sm border border-primary/25 bg-secondary/60 px-3 py-2 text-sm text-muted-foreground">
            <Eye aria-hidden className="size-4 shrink-0" />
            {children}
        </p>
    );
}
