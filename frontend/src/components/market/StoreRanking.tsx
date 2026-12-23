import { Chip } from "@/components/system/Chip";
import { formatDate } from "@/lib/date";
import { formatMoney, formatSize, perUnitLabel } from "@/lib/market";
import { formatChange, isReliable, type StorePrice } from "@/lib/marketPrices";
import type { ProductUnit } from "@/types/market";

/** Expects the stores already ranked, best first. */
export function StoreRanking({ stores, unit }: { stores: StorePrice[]; unit: ProductUnit }) {
    const best = stores[0];

    return (
        <ol className="divide-y divide-primary/20">
            {stores.map((store, index) => (
                <li className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0" key={store.store_id}>
                    <div className="min-w-0 space-y-1">
                        <p className="break-words font-semibold text-foreground">{store.store_name}</p>
                        <p className="text-sm tabular-nums text-muted-foreground">
                            {formatSize({ ...store, unit })} por {formatMoney(store.total_cents)} ·{" "}
                            {formatDate(store.date)}
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                            {index === 0 && isReliable(store) ? <Chip>Mejor precio</Chip> : null}
                            {store.is_offer ? <Chip tone="muted">Oferta</Chip> : null}
                            {store.isOld ? <Chip tone="muted">Precio antiguo</Chip> : null}
                        </div>
                    </div>
                    <div className="shrink-0 text-right tabular-nums">
                        <p className="font-bold text-foreground">{formatMoney(store.unitCents)}</p>
                        <p className="text-xs text-muted-foreground">{perUnitLabel(unit)}</p>
                        {best && index > 0 && isReliable(best) ? (
                            <p className="text-xs text-muted-foreground">
                                {formatChange(store.unitCents / best.unitCents - 1)}
                            </p>
                        ) : null}
                    </div>
                </li>
            ))}
        </ol>
    );
}
