import { SystemWindow } from "@/components/system/SystemWindow";
import { Button } from "@/components/ui/button";

/** Shown in place of a screen's data when it could not be loaded. */
export function SystemError({ message, onRetry }: { message: string; onRetry: () => void }) {
    return (
        <SystemWindow badge title="Error" variant="alert">
            <p className="text-foreground">El Sistema no respondió.</p>
            <p className="mt-1 text-sm text-muted-foreground">{message}</p>
            <Button
                className="mt-4"
                onClick={onRetry}
                size="touch"
                type="button"
                variant="outline-destructive"
            >
                Reintentar
            </Button>
        </SystemWindow>
    );
}
