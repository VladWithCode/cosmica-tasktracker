import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { PriceHistoryChart } from "@/components/market/PriceHistoryChart";
import { StoreRanking } from "@/components/market/StoreRanking";
import { Chip } from "@/components/system/Chip";
import { Facts } from "@/components/system/Facts";
import { Field, selectClass } from "@/components/system/Field";
import { SystemError } from "@/components/system/SystemError";
import { SystemWindow } from "@/components/system/SystemWindow";
import { Button } from "@/components/ui/button";
import { formatDate, todayDateString } from "@/lib/date";
import { formatMoney, formatSize, formatUnitPrice, perUnitLabel, unitPrice } from "@/lib/market";
import { formatChange, isReliable, lastPriceChange, rankStores } from "@/lib/marketPrices";
import { getProductPricesOpts } from "@/queries/market";
import type { ProductPrice, ProductPrices, ProductUnit } from "@/types/market";

const shownPrices = 10;

export function ProductPage({ id }: { id: string }) {
    const { data, error, isError, refetch } = useQuery(getProductPricesOpts(id));

    return (
        <main className="mx-auto min-h-full max-w-3xl space-y-6 px-4 pb-28 pt-6 sm:px-6">
            {data ? (
                <Prices prices={data} />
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

function Prices({ prices }: { prices: ProductPrices }) {
    const { product, history, current } = prices;
    const { unit } = product;
    const stores = rankStores(current, unit, todayDateString());

    if (history.length === 0) {
        return (
            <SystemWindow glow="md" subtitle={product.category || undefined} title={product.name}>
                <p className="py-4 text-center text-muted-foreground">
                    Aún no hay precios de este producto. Agrégalo en una compra para empezar.
                </p>
            </SystemWindow>
        );
    }
    return (
        <>
            <Summary history={history} prices={prices} stores={stores} />
            {stores.length > 0 ? (
                <SystemWindow
                    glow="none"
                    subtitle={`Precio ${perUnitLabel(unit)} más reciente de cada tienda`}
                    title="Dónde conviene"
                >
                    <StoreRanking stores={stores} unit={unit} />
                </SystemWindow>
            ) : null}
            <History history={history} unit={unit} />
        </>
    );
}

function Summary({
    history,
    prices: { product },
    stores,
}: {
    history: ProductPrice[];
    prices: ProductPrices;
    stores: ReturnType<typeof rankStores>;
}) {
    const { unit } = product;
    const best = stores.find(isReliable);
    const change = lastPriceChange(history, unit);
    const lowest = history.reduce((low, price) =>
        unitPrice(price, unit) < unitPrice(low, unit) ? price : low,
    );

    return (
        <SystemWindow glow="md" subtitle={product.category || undefined} title={product.name}>
            {best ? (
                <div className="mb-4">
                    <p className="text-sm font-semibold text-muted-foreground">Mejor precio actual</p>
                    <p className="text-4xl font-bold tabular-nums text-foreground">
                        {formatMoney(best.unitCents)}{" "}
                        <span className="text-base font-semibold text-muted-foreground">
                            {perUnitLabel(unit)}
                        </span>
                    </p>
                    <p className="text-foreground">en {best.store_name}</p>
                </div>
            ) : (
                <p className="mb-4 text-sm text-muted-foreground">
                    No hay un precio normal reciente para recomendar una tienda.
                </p>
            )}
            <Facts
                facts={[
                    [
                        "Cambio",
                        change
                            ? `${formatChange(change.ratio)} en ${change.last.store_name} desde el ${formatDate(change.previous.date)}`
                            : "Falta otro precio de la misma tienda",
                    ],
                    ["Más bajo", `${formatMoney(unitPrice(lowest, unit))} · ${lowest.store_name}`],
                    ["Precios guardados", String(history.length)],
                ]}
            />
        </SystemWindow>
    );
}

function History({ history, unit }: { history: ProductPrice[]; unit: ProductUnit }) {
    const [storeId, setStoreId] = useState("");
    const [showAll, setShowAll] = useState(false);
    const stores = [...new Map(history.map((price) => [price.store_id, price.store_name]))].sort(
        ([, a], [, b]) => a.localeCompare(b, "es"),
    );
    const listed = history.filter((price) => !storeId || price.store_id === storeId);

    return (
        <SystemWindow glow="none" subtitle={`Precio ${perUnitLabel(unit)} con el tiempo`} title="Historial">
            <div className="space-y-4">
                {stores.length > 1 ? (
                    <Field label="Tienda">
                        {(input) => (
                            <select
                                {...input}
                                className={selectClass}
                                onChange={(event) => setStoreId(event.target.value)}
                                value={storeId}
                            >
                                <option value="">Todas</option>
                                {stores.map(([id, name]) => (
                                    <option key={id} value={id}>
                                        {name}
                                    </option>
                                ))}
                            </select>
                        )}
                    </Field>
                ) : null}
                {history.length > 1 ? (
                    <PriceHistoryChart
                        history={history}
                        storeId={storeId || (stores.length === 1 ? stores[0]![0] : null)}
                        unit={unit}
                    />
                ) : null}
                <ul className="divide-y divide-primary/20 border-t border-primary/20">
                    {listed.slice(0, showAll ? undefined : shownPrices).map((price, index) => (
                        <li key={index}>
                            <Link
                                className="flex items-start justify-between gap-3 rounded-sm py-3 outline-none transition-colors duration-150 hover:bg-secondary/60 focus-visible:ring-[3px] focus-visible:ring-ring/50"
                                params={{ id: price.ticket_id }}
                                to="/market/$id"
                            >
                                <span className="min-w-0">
                                    <span className="block break-words font-semibold text-foreground">
                                        {price.store_name}
                                    </span>
                                    <span className="block text-sm tabular-nums text-muted-foreground">
                                        {formatDate(price.date)} · {formatSize({ ...price, unit })} por{" "}
                                        {formatMoney(price.total_cents)}
                                    </span>
                                </span>
                                <span className="flex shrink-0 flex-col items-end gap-1 text-sm font-semibold tabular-nums text-foreground">
                                    {formatUnitPrice({ ...price, unit })}
                                    {price.is_offer ? <Chip tone="muted">Oferta</Chip> : null}
                                </span>
                            </Link>
                        </li>
                    ))}
                </ul>
                {listed.length > shownPrices && !showAll ? (
                    <Button
                        className="w-full"
                        onClick={() => setShowAll(true)}
                        size="touch"
                        type="button"
                        variant="outline"
                    >
                        Ver los {listed.length} precios
                    </Button>
                ) : null}
            </div>
        </SystemWindow>
    );
}
