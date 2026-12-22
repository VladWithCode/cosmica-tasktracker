import { useId, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { BellRing, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { SystemDialog } from "@/components/system/SystemDialog";
import { Button } from "@/components/ui/button";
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
        <SystemDialog
            description={`${ownerName} recibirá un mensaje sobre «${task?.title ?? ""}».`}
            onOpenChange={(open) => (open ? undefined : onClose())}
            open={task !== null}
            title="Enviar recordatorio"
        >
            {task ? <PingForm onClose={onClose} ownerName={ownerName} taskId={task.id} /> : null}
        </SystemDialog>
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
            className="space-y-4"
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
                <Button onClick={onClose} size="touch" type="button" variant="outline">
                    Cancelar
                </Button>
                <Button disabled={ping.isPending} size="touch" type="submit">
                    {ping.isPending ? (
                        <Loader2 aria-hidden className="animate-spin" />
                    ) : (
                        <BellRing aria-hidden />
                    )}
                    Enviar
                </Button>
            </div>
        </form>
    );
}
