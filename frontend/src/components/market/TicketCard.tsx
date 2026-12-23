import { Link } from "@tanstack/react-router";
import { Chip } from "@/components/system/Chip";
import { formatDayShort } from "@/lib/date";
import { formatMoney } from "@/lib/market";
import type { Ticket } from "@/types/market";

export function TicketCard({ ticket }: { ticket: Ticket }) {
    const names = ticket.items.map((item) => item.product_name).join(", ");

    return (
        <Link
            className="block rounded-sm border border-primary/25 bg-card p-4 outline-none transition-colors duration-150 hover:border-primary/50 focus-visible:ring-[3px] focus-visible:ring-ring/50"
            params={{ id: ticket.id }}
            to="/market/$id"
        >
            <div className="flex items-baseline justify-between gap-3">
                <p className="min-w-0 break-words font-semibold text-foreground">{ticket.store.name}</p>
                {ticket.kind === "purchase" ? (
                    <p className="shrink-0 font-bold tabular-nums text-foreground">
                        {formatMoney(ticket.total_cents)}
                    </p>
                ) : (
                    <span className="shrink-0">
                        <Chip tone="muted">Solo precios</Chip>
                    </span>
                )}
            </div>
            <p className="mt-1 line-clamp-2 break-words text-sm text-muted-foreground">
                <time dateTime={ticket.date}>{formatDayShort(ticket.date)}</time> · {names}
            </p>
        </Link>
    );
}
