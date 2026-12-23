import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { SquarePen, Trash2 } from "lucide-react";
import { Chip } from "@/components/system/Chip";
import { SystemError } from "@/components/system/SystemError";
import { SystemWindow } from "@/components/system/SystemWindow";
import { Button } from "@/components/ui/button";
import { useGoBack } from "@/hooks/useGoBack";
import { formatDayLong } from "@/lib/date";
import { formatMoney, formatSize, formatUnitPrice } from "@/lib/market";
import { deleteTicketWithUndo, getTicketOpts } from "@/queries/market";
import type { Ticket } from "@/types/market";

export function TicketDetailPage({ id }: { id: string }) {
    const { data: ticket, error, isError, refetch } = useQuery(getTicketOpts(id));

    return (
        <main className="mx-auto min-h-full max-w-3xl px-4 pb-28 pt-6 sm:px-6">
            {ticket ? (
                <TicketDetail ticket={ticket} />
            ) : isError ? (
                <SystemError message={error.message} onRetry={() => void refetch()} />
            ) : (
                <div
                    aria-label="Cargando datos del Sistema"
                    className="h-80 animate-pulse rounded-sm border border-primary/25 bg-card"
                    role="status"
                />
            )}
        </main>
    );
}

function TicketDetail({ ticket }: { ticket: Ticket }) {
    const goBack = useGoBack("/market");
    const isPurchase = ticket.kind === "purchase";

    const remove = () => {
        deleteTicketWithUndo(ticket.id);
        goBack();
    };

    return (
        <SystemWindow
            actions={isPurchase ? null : <Chip tone="muted">Solo precios</Chip>}
            glow="md"
            subtitle={formatDayLong(ticket.date)}
            title={ticket.store.name}
        >
            <ul className="divide-y divide-primary/20">
                {ticket.items.map((item, index) => (
                    <li className="flex items-start justify-between gap-3 py-3 first:pt-0" key={index}>
                        <div className="min-w-0">
                            <Link
                                className="break-words rounded-sm font-semibold text-foreground underline-offset-4 outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50"
                                params={{ id: item.product_id }}
                                to="/market/products/$id"
                            >
                                {item.product_name}
                            </Link>
                            <p className="mt-0.5 text-sm tabular-nums text-muted-foreground">
                                {formatSize(item)} · {formatUnitPrice(item)}
                            </p>
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-1">
                            <p className="font-semibold tabular-nums text-foreground">
                                {formatMoney(item.total_cents)}
                            </p>
                            {item.is_offer ? <Chip>Oferta</Chip> : null}
                        </div>
                    </li>
                ))}
            </ul>
            {isPurchase ? (
                <p className="flex items-baseline justify-between gap-3 border-t border-primary/40 pt-3">
                    <span className="text-sm font-semibold text-foreground">Total</span>
                    <span className="text-2xl font-bold tabular-nums text-foreground">
                        {formatMoney(ticket.total_cents)}
                    </span>
                </p>
            ) : null}
            <div className="mt-6 flex flex-wrap justify-end gap-2 border-t border-primary/20 pt-4">
                <Button onClick={remove} size="touch" type="button" variant="outline-destructive">
                    <Trash2 aria-hidden />
                    Eliminar
                </Button>
                <Button asChild size="touch" variant="outline">
                    <Link params={{ id: ticket.id }} to="/market/$id/edit">
                        <SquarePen aria-hidden />
                        Editar
                    </Link>
                </Button>
            </div>
        </SystemWindow>
    );
}
