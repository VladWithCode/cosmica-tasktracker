import type { ReactNode } from "react";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

interface SystemDialogProps {
    title: string;
    description: string;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    variant?: "default" | "alert";
    children: ReactNode;
}

export function SystemDialog({
    title,
    description,
    open,
    onOpenChange,
    variant = "default",
    children,
}: SystemDialogProps) {
    const isAlert = variant === "alert";

    return (
        <Dialog onOpenChange={onOpenChange} open={open}>
            <DialogContent
                className={cn(
                    "hud-corners flex max-h-[85dvh] flex-col gap-0 rounded-sm bg-card p-0 shadow-glow-md",
                    isAlert
                        ? "border-destructive/60 [--glow:var(--destructive)] [--hud-corner:var(--destructive)]"
                        : "border-primary/50",
                )}
            >
                <DialogHeader className="shrink-0 border-b border-inherit bg-secondary/60 px-4 py-3 pr-12 text-left">
                    <DialogTitle
                        className={cn(
                            "text-glow font-display text-sm font-bold uppercase leading-normal tracking-[0.18em]",
                            isAlert ? "text-destructive" : "text-primary-text",
                        )}
                    >
                        <span aria-hidden>{"[\u00a0"}</span>
                        {title}
                        <span aria-hidden>{"\u00a0]"}</span>
                    </DialogTitle>
                    <DialogDescription>{description}</DialogDescription>
                </DialogHeader>
                {/* The body scrolls, not the frame: the corners sit outside the frame and would overflow it. */}
                <div className="min-h-0 overflow-y-auto p-4">{children}</div>
            </DialogContent>
        </Dialog>
    );
}
