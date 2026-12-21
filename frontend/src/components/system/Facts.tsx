/** Short label and value pairs in a grid. */
export function Facts({ facts }: { facts: Array<[label: string, value: string]> }) {
    return (
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {facts.map(([label, value]) => (
                <div className="rounded-sm border border-primary/25 px-3 py-2" key={label}>
                    <dt className="text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground">
                        {label}
                    </dt>
                    <dd className="mt-0.5 break-words font-semibold tabular-nums text-foreground">
                        {value}
                    </dd>
                </div>
            ))}
        </dl>
    );
}
