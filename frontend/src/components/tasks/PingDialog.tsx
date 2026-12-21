import { useId, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { BellRing, Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { pingTaskOpts } from "@/queries/sharing";

const MESSAGE_LIMIT = 280;

interface PingDialogProps {
    ownerName: string;
    task: { id: string; title: string } | null;
    onClose: () => void;
}

export function PingDialog({ ownerName, task, onClose }: PingDialogProps) {
    return (
        <Dialog onOpenChange={(open) => (open ? undefined : onClose())} open={task !== null}>
            <DialogContent className="hud-corners gap-0 rounded-sm border-primary/50 bg-card p-0 shadow-glow-md">
                <DialogHeader className="border-b border-primary/30 bg-secondary/60 px-4 py-3 text-left">
                    <DialogTitle className="text-glow font-display text-sm font-bold uppercase tracking-[0.18em] text-primary-text">
                        <span aria-hidden>[ </span>
                        Enviar recordatorio
                        <span aria-hidden> ]</span>
                    </DialogTitle>
                    <DialogDescription>
                        {ownerName} recibirá un mensaje sobre «{task?.title}».
                    </DialogDescription>
                </DialogHeader>
                {task ? <PingForm onClose={onClose} ownerName={ownerName} taskId={task.id} /> : null}
            </DialogContent>
        </Dialog>
    );
}

function PingForm({
    onClose,
    ownerName,
    taskId,
}: {
    onClose: () => void;
    ownerName: string;
    taskId: string;
}) {
    const [message, setMessage] = useState("");
    const messageId = useId();
    const ping = useMutation(pingTaskOpts);

    const send = () => {
        ping.mutate(
            { taskId, message },
            {
                onSuccess: () => {
                    toast.success(`Recordatorio enviado a ${ownerName}.`);
                    onClose();
                },
                onError: (error) => {
                    toast.error(error.message || "No se pudo enviar el recordatorio.");
                },
            },
        );
    };

    return (
        <form
            className="space-y-4 p-4"
            onSubmit={(event) => {
                event.preventDefault();
                send();
            }}
        >
            <div className="space-y-2">
                <label className="text-sm font-semibold text-foreground" htmlFor={messageId}>
                    Mensaje (opcional)
                </label>
                <Textarea
                    className="rounded-sm"
                    id={messageId}
                    maxLength={MESSAGE_LIMIT}
                    onChange={(event) => setMessage(event.target.value)}
                    value={message}
                />
                <p className="text-right text-xs tabular-nums text-muted-foreground">
                    {message.length}/{MESSAGE_LIMIT}
                </p>
            </div>
            <div className="flex justify-end gap-2">
                <button
                    className="flex h-11 items-center rounded-sm border border-primary/40 px-4 text-sm font-semibold text-primary-text transition-colors duration-150 hover:bg-secondary"
                    onClick={onClose}
                    type="button"
                >
                    Cancelar
                </button>
                <button
                    className="flex h-11 items-center gap-2 rounded-sm bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-glow-sm transition-transform duration-150 active:scale-[0.98] disabled:opacity-60"
                    disabled={ping.isPending}
                    type="submit"
                >
                    {ping.isPending ? (
                        <Loader2 aria-hidden className="size-4 animate-spin" />
                    ) : (
                        <BellRing aria-hidden className="size-4" />
                    )}
                    Enviar
                </button>
            </div>
        </form>
    );
}
