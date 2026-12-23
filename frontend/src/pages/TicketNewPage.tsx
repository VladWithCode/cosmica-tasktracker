import { useCallback, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { TicketForm } from "@/components/market/TicketForm";
import { ConfirmDialog } from "@/components/system/ConfirmDialog";
import { SystemError } from "@/components/system/SystemError";
import { SystemWindow } from "@/components/system/SystemWindow";
import { useGoBack } from "@/hooks/useGoBack";
import { newId } from "@/lib/market";
import {
    emptyTicketForm,
    hasTicketContent,
    toTicketInput,
    type TicketFormValues,
} from "@/lib/schemas/ticketForm";
import { getMarketCatalogOpts, useSaveTicket } from "@/queries/market";
import { useTicketDraftStore } from "@/stores/ticketDraft";

export function TicketNewPage({ userId }: { userId: string }) {
    const navigate = useNavigate();
    const goBack = useGoBack("/market");
    const { data: catalog, error, refetch } = useQuery(getMarketCatalogOpts);
    const setDraft = useTicketDraftStore((state) => state.setDraft);
    const [isDiscarding, setIsDiscarding] = useState(false);
    const [initial] = useState(() => {
        const { draft } = useTicketDraftStore.getState();
        const isOwn = draft?.userId === userId && hasTicketContent(draft.values);
        return isOwn
            ? { id: draft.id, values: draft.values, isRecovered: true }
            : { id: newId(), values: emptyTicketForm(), isRecovered: false };
    });
    const saveTicket = useSaveTicket(initial.id);

    const keepDraft = useCallback(
        (values: TicketFormValues) => setDraft({ id: initial.id, userId, values }),
        [initial.id, setDraft, userId],
    );
    const discard = () => {
        setDraft(null);
        goBack();
    };
    const cancel = () => {
        const { draft } = useTicketDraftStore.getState();
        if (draft && hasTicketContent(draft.values)) {
            setIsDiscarding(true);
        } else {
            discard();
        }
    };

    return (
        <main className="mx-auto min-h-full max-w-3xl px-4 pb-28 pt-6 sm:px-6">
            {catalog ? (
                <SystemWindow
                    glow="md"
                    subtitle={
                        initial.isRecovered
                            ? "Recuperamos el ticket que dejaste sin guardar"
                            : "Registra lo que compraste o los precios que viste"
                    }
                    title="Nueva compra"
                >
                    <TicketForm
                        cancelLabel="Descartar"
                        catalog={catalog}
                        defaultValues={initial.values}
                        error={saveTicket.error?.message}
                        onCancel={cancel}
                        onChange={keepDraft}
                        onSubmit={(values) =>
                            saveTicket.mutate(toTicketInput(values), {
                                onSuccess: (ticket) => {
                                    setDraft(null);
                                    void navigate({
                                        to: "/market",
                                        search: { month: ticket.date.slice(0, 7) },
                                        replace: true,
                                    });
                                },
                            })
                        }
                        pending={saveTicket.isPending}
                        submitLabel="Guardar"
                    />
                </SystemWindow>
            ) : error ? (
                <SystemError message={error.message} onRetry={() => void refetch()} />
            ) : (
                <div
                    aria-label="Cargando datos del Sistema"
                    className="h-96 animate-pulse rounded-sm border border-primary/25 bg-card"
                    role="status"
                />
            )}
            <ConfirmDialog
                confirmLabel="Descartar"
                description="Se borrará lo que escribiste en este ticket."
                onConfirm={discard}
                onOpenChange={setIsDiscarding}
                open={isDiscarding}
                title="Descartar ticket"
                variant="alert"
            />
        </main>
    );
}
