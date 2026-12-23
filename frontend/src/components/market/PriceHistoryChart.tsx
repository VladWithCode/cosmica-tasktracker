import { useState, type PointerEvent } from "react";
import { formatDate, parseDateString } from "@/lib/date";
import { formatMoney, perUnitLabel, unitPrice } from "@/lib/market";
import { priceTicks } from "@/lib/marketPrices";
import { cn } from "@/lib/utils";
import type { ProductPrice, ProductUnit } from "@/types/market";

interface PriceHistoryChartProps {
    /** Newest first. */
    history: ProductPrice[];
    unit: ProductUnit;
    /** The store whose prices are joined by a line, or null to treat all alike. */
    storeId: string | null;
}

/**
 * Unit prices over time. The list of prices next to the chart has the same
 * data as text, so the plot itself stays out of the way of screen readers.
 */
export function PriceHistoryChart({ history, unit, storeId }: PriceHistoryChartProps) {
    const [active, setActive] = useState<ProductPrice | null>(null);
    const ticks = priceTicks(history.map((price) => unitPrice(price, unit)));
    const low = ticks[0]!;
    const high = ticks[ticks.length - 1]!;
    const firstDate = history[history.length - 1]!.date;
    const lastDate = history[0]!.date;
    const start = parseDateString(firstDate).getTime();
    const span = parseDateString(lastDate).getTime() - start;

    const height = (cents: number) => 100 - ((cents - low) * 100) / (high - low);
    const points = history
        .map((price) => ({
            price,
            x: span === 0 ? 50 : ((parseDateString(price.date).getTime() - start) * 100) / span,
            y: height(unitPrice(price, unit)),
            isChosen: storeId === null || price.store_id === storeId,
        }))
        .reverse()
        // The chosen store is drawn last, over the others.
        .sort((a, b) => Number(a.isChosen) - Number(b.isChosen));
    const line = storeId === null ? [] : points.filter(({ isChosen }) => isChosen);

    const pickNearest = (event: PointerEvent<HTMLDivElement>) => {
        const box = event.currentTarget.getBoundingClientRect();
        const distance = (point: { x: number; y: number }) =>
            Math.hypot(
                box.left + (point.x * box.width) / 100 - event.clientX,
                box.top + (point.y * box.height) / 100 - event.clientY,
            );
        setActive(points.reduce((best, point) => (distance(point) < distance(best) ? point : best)).price);
    };

    return (
        <figure aria-label={`Precio ${perUnitLabel(unit)} del ${formatDate(firstDate)} al ${formatDate(lastDate)}`}>
            <p aria-hidden className="min-h-10 text-sm text-muted-foreground">
                {active ? (
                    <>
                        <span className="font-semibold text-foreground">
                            {formatMoney(unitPrice(active, unit))} {perUnitLabel(unit)}
                            {active.is_offer ? ", oferta" : ""}
                        </span>
                        <br />
                        {active.store_name} · {formatDate(active.date)}
                    </>
                ) : (
                    "Elige un punto para ver su detalle."
                )}
            </p>
            <div aria-hidden className="mt-4 flex gap-3">
                <div className="relative h-44 w-16 shrink-0 text-right text-xs tabular-nums text-muted-foreground">
                    {ticks.map((tick) => (
                        <span
                            className="absolute right-0 -translate-y-1/2"
                            key={tick}
                            style={{ top: `${height(tick)}%` }}
                        >
                            {formatMoney(tick)}
                        </span>
                    ))}
                </div>
                <div className="relative h-44 min-w-0 flex-1 px-2">
                    {ticks.map((tick) => (
                        <span
                            className="absolute inset-x-0 h-px bg-border"
                            key={tick}
                            style={{ top: `${height(tick)}%` }}
                        />
                    ))}
                    <div
                        className="relative h-full touch-pan-y"
                        onPointerDown={pickNearest}
                        onPointerMove={pickNearest}
                    >
                        {line.length > 1 ? (
                            <svg
                                className="absolute inset-0 size-full overflow-visible"
                                preserveAspectRatio="none"
                                viewBox="0 0 100 100"
                            >
                                <polyline
                                    className="fill-none stroke-chart-1 stroke-2"
                                    points={line.map(({ x, y }) => `${x},${y}`).join(" ")}
                                    vectorEffect="non-scaling-stroke"
                                />
                            </svg>
                        ) : null}
                        {points.map(({ price, x, y, isChosen }, index) => (
                            <span
                                className={cn(
                                    "absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 ring-2 ring-card transition-transform duration-150",
                                    isChosen ? "border-chart-1" : "border-chart-2",
                                    price.is_offer ? "bg-card" : isChosen ? "bg-chart-1" : "bg-chart-2",
                                    price === active && "scale-150",
                                )}
                                key={index}
                                style={{ left: `${x}%`, top: `${y}%` }}
                            />
                        ))}
                    </div>
                </div>
            </div>
            <div
                aria-hidden
                className="ml-19 mt-3 flex justify-between gap-3 text-xs tabular-nums text-muted-foreground"
            >
                <span>{formatDate(firstDate)}</span>
                {span > 0 ? <span>{formatDate(lastDate)}</span> : null}
            </div>
            <div aria-hidden className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                <LegendDot className="border-chart-1 bg-chart-1" label="Precio normal" />
                <LegendDot className="border-chart-1 bg-card" label="Oferta" />
                {storeId === null ? null : (
                    <LegendDot className="border-chart-2 bg-chart-2" label="Otras tiendas" />
                )}
            </div>
        </figure>
    );
}

function LegendDot({ className, label }: { className: string; label: string }) {
    return (
        <span className="flex items-center gap-1.5">
            <span className={cn("size-2.5 rounded-full border-2", className)} />
            {label}
        </span>
    );
}
