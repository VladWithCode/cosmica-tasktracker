import type { ReactNode } from "react";
import { SystemWindow } from "@/components/system/SystemWindow";
import { formatMoney } from "@/lib/market";
import type { ShoppingPlan } from "@/lib/shoppingPlan";

/** Expects a plan with at least one known price. */
export function ShoppingPlanWindow({ plan }: { plan: ShoppingPlan }) {
    const { single, split, splitCents, unpriced } = plan;
    // Only a store that has everything the split trip has is a fair comparison.
    const complete = single.find(({ missing }) => missing.length === unpriced.length);
    const saved = complete ? complete.totalCents - splitCents : 0;

    return (
        <SystemWindow
            glow="none"
            subtitle="Estimado con los últimos precios que guardaste"
            title="Dónde comprar"
        >
            <div className="space-y-6">
                {split.length > 1 ? (
                    <Section title="Cada cosa donde conviene">
                        <p className="text-3xl font-bold tabular-nums text-foreground">
                            {formatMoney(splitCents)}
                        </p>
                        <p className="text-sm text-muted-foreground">
                            En {split.length} tiendas
                            {complete && saved > 0
                                ? `. Ahorras ${formatMoney(saved)} frente a comprar todo en ${complete.storeName}`
                                : ""}
                            .{unpriced.length > 0 ? ` No incluye: ${unpriced.join(", ")}.` : ""}
                        </p>
                        <ul className="divide-y divide-primary/20">
                            {split.map((trip) => (
                                <li className="py-3 last:pb-0" key={trip.storeId}>
                                    <TripLine cents={trip.totalCents} name={trip.storeName} />
                                    <p className="break-words text-sm text-muted-foreground">
                                        {trip.products.join(", ")}
                                    </p>
                                </li>
                            ))}
                        </ul>
                    </Section>
                ) : null}
                <Section title="Todo en una tienda">
                    <ul className="divide-y divide-primary/20">
                        {single.map((trip) => (
                            <li className="py-3 first:pt-0 last:pb-0" key={trip.storeId}>
                                <TripLine cents={trip.totalCents} name={trip.storeName} />
                                <p className="break-words text-sm text-muted-foreground">
                                    {trip.missing.length === 0
                                        ? "Tiene precio de toda la lista"
                                        : `Sin precio: ${trip.missing.join(", ")}`}
                                </p>
                            </li>
                        ))}
                    </ul>
                </Section>
            </div>
        </SystemWindow>
    );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
    return (
        <section className="space-y-2">
            <h3 className="text-sm font-bold text-primary-text">{title}</h3>
            {children}
        </section>
    );
}

function TripLine({ name, cents }: { name: string; cents: number }) {
    return (
        <p className="flex items-baseline justify-between gap-3">
            <span className="min-w-0 break-words font-semibold text-foreground">{name}</span>
            <span className="shrink-0 font-bold tabular-nums text-foreground">{formatMoney(cents)}</span>
        </p>
    );
}
