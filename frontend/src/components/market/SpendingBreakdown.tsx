import { useState } from "react";
import { ChoiceGroup } from "@/components/system/Field";
import { formatMoney } from "@/lib/market";
import { spendingBy } from "@/lib/marketPrices";
import type { Ticket } from "@/types/market";

const groupOptions = [
    { value: "category", label: "Categoría" },
    { value: "store", label: "Tienda" },
] as const;

export function SpendingBreakdown({ purchases }: { purchases: Ticket[] }) {
    const [group, setGroup] = useState<"category" | "store">("category");
    const rows = spendingBy(group, purchases);
    const total = rows.reduce((sum, { cents }) => sum + cents, 0);
    const largest = Math.max(...rows.map(({ cents }) => cents));

    return (
        <div className="mt-5 space-y-4">
            <ChoiceGroup label="Repartido por" onChange={setGroup} options={groupOptions} value={group} />
            <ul className="space-y-3">
                {rows.map(({ name, cents }) => (
                    <li key={name}>
                        <div className="flex items-baseline justify-between gap-3 text-sm">
                            <span className="min-w-0 break-words font-semibold text-foreground">{name}</span>
                            <span className="shrink-0 tabular-nums text-foreground">
                                {formatMoney(cents)}{" "}
                                <span className="text-muted-foreground">
                                    · {Math.round((cents * 100) / total)}%
                                </span>
                            </span>
                        </div>
                        <div aria-hidden className="mt-1 h-2">
                            <div
                                className="h-full min-w-1 rounded-r-sm bg-chart-1"
                                style={{ width: `${(cents * 100) / largest}%` }}
                            />
                        </div>
                    </li>
                ))}
            </ul>
        </div>
    );
}
