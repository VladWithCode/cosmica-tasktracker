import { useQuery } from "@tanstack/react-query";
import { TicketForm } from "@/components/market/TicketForm";
import { SystemError } from "@/components/system/SystemError";
import { SystemWindow } from "@/components/system/SystemWindow";
import { useGoBack } from "@/hooks/useGoBack";
import { ticketToForm, toTicketInput } from "@/lib/schemas/ticketForm";
import { getMarketCatalogOpts, getTicketOpts, useSaveTicket } from "@/queries/market";

export function TicketEditPage({ id }: { id: string }) {
    const leave = useGoBack("/market");
    const ticket = useQuery(getTicketOpts(id));
    const catalog = useQuery(getMarketCatalogOpts);
    const saveTicket = useSaveTicket(id);
    const error = ticket.error ?? catalog.error;

    return (
        <main className="mx-auto min-h-full max-w-3xl px-4 pb-28 pt-6 sm:px-6">
            {ticket.data && catalog.data ? (
                <SystemWindow glow="md" subtitle="Corrige lo que haga falta" title="Editar ticket">
                    <TicketForm
                        cancelLabel="Cancelar"
                        catalog={catalog.data}
                        defaultValues={ticketToForm(ticket.data)}
                        error={saveTicket.error?.message}
                        onCancel={leave}
                        onSubmit={(values) =>
                            saveTicket.mutate(toTicketInput(values), { onSuccess: leave })
                        }
                        pending={saveTicket.isPending}
                        submitLabel="Guardar cambios"
                    />
                </SystemWindow>
            ) : error ? (
                <SystemError
                    message={error.message}
                    onRetry={() => void Promise.all([ticket.refetch(), catalog.refetch()])}
                />
            ) : (
                <div
                    aria-label="Cargando datos del Sistema"
                    className="h-96 animate-pulse rounded-sm border border-primary/25 bg-card"
                    role="status"
                />
            )}
        </main>
    );
}
