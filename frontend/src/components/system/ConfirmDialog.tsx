import { Loader2 } from "lucide-react";
import { SystemDialog } from "@/components/system/SystemDialog";
import { Button } from "@/components/ui/button";

interface ConfirmDialogProps {
    title: string;
    description: string;
    confirmLabel: string;
    open: boolean;
    pending?: boolean;
    variant?: "default" | "alert";
    onConfirm: () => void;
    onOpenChange: (open: boolean) => void;
}

export function ConfirmDialog({
    title,
    description,
    confirmLabel,
    open,
    pending = false,
    variant = "default",
    onConfirm,
    onOpenChange,
}: ConfirmDialogProps) {
    return (
        <SystemDialog
            description={description}
            onOpenChange={onOpenChange}
            open={open}
            title={title}
            variant={variant}
        >
            <div className="flex flex-wrap justify-end gap-2">
                <Button
                    disabled={pending}
                    onClick={() => onOpenChange(false)}
                    size="touch"
                    type="button"
                    variant="outline"
                >
                    Cancelar
                </Button>
                <Button
                    disabled={pending}
                    onClick={onConfirm}
                    size="touch"
                    type="button"
                    variant={variant === "alert" ? "destructive" : "default"}
                >
                    {pending ? <Loader2 aria-hidden className="animate-spin" /> : null}
                    {confirmLabel}
                </Button>
            </div>
        </SystemDialog>
    );
}
