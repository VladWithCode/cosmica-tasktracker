import { Link } from "@tanstack/react-router";

const tabs = [
    { label: "Compras", to: "/market" },
    { label: "Lista", to: "/market/list" },
    { label: "Productos", to: "/market/catalog" },
] as const;

export function MarketTabs() {
    return (
        <nav aria-label="Secciones del mercado">
            <ul className="grid auto-cols-fr grid-flow-col gap-2">
                {tabs.map(({ label, to }) => (
                    <li key={to}>
                        <Link
                            activeOptions={{ exact: true, includeSearch: false }}
                            className="flex h-11 items-center justify-center rounded-sm border border-primary/25 bg-card px-2 text-sm font-semibold text-muted-foreground outline-none transition-colors duration-150 hover:bg-secondary focus-visible:ring-[3px] focus-visible:ring-ring/50 data-[status=active]:border-primary data-[status=active]:bg-secondary data-[status=active]:text-primary-text"
                            to={to}
                        >
                            {label}
                        </Link>
                    </li>
                ))}
            </ul>
        </nav>
    );
}
