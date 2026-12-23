import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight, Package, Plus } from "lucide-react";
import { dayNavNeutralAction, dayNavPrimaryAction } from "@/components/layout/DayNavHeader";
import { TicketCard } from "@/components/market/TicketCard";
import { SystemError } from "@/components/system/SystemError";
import { SystemWindow } from "@/components/system/SystemWindow";
import { Button } from "@/components/ui/button";
import { formatMonth, shiftMonth } from "@/lib/date";
import { formatMoney, monthRange } from "@/lib/market";
import { getTicketsOpts } from "@/queries/market";
import { useHiddenItemsStore } from "@/stores/hiddenItems";

/** `month` is `YYYY-MM`. */
export function MarketPage({ month }: { month: string }) {
    const navigate = useNavigate();
    const range = monthRange(month);
    const { data, error, isError, isPending, refetch } = useQuery(getTicketsOpts(range));
    const deletedIds = useHiddenItemsStore((state) => state.ids);
    const tickets = data?.filter((ticket) => !deletedIds.has(ticket.id));
    const spent = (tickets ?? [])
        .filter((ticket) => ticket.kind === "purchase")
        .reduce((total, ticket) => total + ticket.total_cents, 0);

    const goToMonth = (months: number) =>
        void navigate({ to: "/market", search: { month: shiftMonth(range.from, months).slice(0, 7) } });

    return (
        <main className="mx-auto min-h-full max-w-3xl px-4 pb-28 sm:px-6">
            <header className="sticky top-0 z-30 -mx-4 mb-4 flex items-center gap-2 border-b border-primary/20 bg-background/90 px-4 py-1.5 backdrop-blur-md sm:-mx-6 sm:px-6">
                <Link aria-label="Productos y tiendas" className={dayNavNeutralAction} to="/market/catalog">
                    <Package aria-hidden className="size-5" />
                </Link>
                <div className="flex min-w-0 flex-1 items-center justify-center gap-1">
                    <button
                        aria-label="Mes anterior"
                        className={dayNavNeutralAction}
                        onClick={() => goToMonth(-1)}
                        type="button"
                    >
                        <ChevronLeft aria-hidden className="size-5" />
                    </button>
                    <p className="min-w-0 truncate text-center font-display text-sm font-bold tracking-wide text-foreground sm:text-base">
                        {formatMonth(range.from)}
                    </p>
                    <button
                        aria-label="Mes siguiente"
                        className={dayNavNeutralAction}
                        onClick={() => goToMonth(1)}
                        type="button"
                    >
                        <ChevronRight aria-hidden className="size-5" />
                    </button>
                </div>
                <Link aria-label="Nueva compra" className={dayNavPrimaryAction} to="/market/new">
                    <Plus aria-hidden className="size-5" />
                </Link>
            </header>

            {isError ? (
                <SystemError message={error.message} onRetry={() => void refetch()} />
            ) : (
                <SystemWindow glow="md" subtitle="Tus compras y los precios que viste" title="Mercado">
                    {isPending ? (
                        <div aria-label="Cargando datos del Sistema" className="space-y-3" role="status">
                            {[0, 1, 2].map((row) => (
                                <div className="h-20 animate-pulse rounded-sm bg-muted" key={row} />
                            ))}
                        </div>
                    ) : null}
                    {tickets?.length === 0 ? (
                        <div aria-live="polite" className="py-6 text-center">
                            <p className="text-lg font-semibold text-foreground">
                                No hay compras en este mes.
                            </p>
                            <Button asChild className="mt-5" size="touch">
                                <Link to="/market/new">
                                    <Plus aria-hidden />
                                    Registrar compra
                                </Link>
                            </Button>
                        </div>
                    ) : null}
                    {tickets && tickets.length > 0 ? (
                        <>
                            <p className="text-sm font-semibold text-muted-foreground">Gasto del mes</p>
                            <p className="mb-4 text-4xl font-bold tabular-nums text-foreground">
                                {formatMoney(spent)}
                            </p>
                            <ul className="space-y-3">
                                {tickets.map((ticket) => (
                                    <li key={ticket.id}>
                                        <TicketCard ticket={ticket} />
                                    </li>
                                ))}
                            </ul>
                        </>
                    ) : null}
                </SystemWindow>
            )}
        </main>
    );
}
