import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { SquarePen } from "lucide-react";
import { MarketTabs } from "@/components/market/MarketTabs";
import { ProductDialog } from "@/components/market/ProductDialog";
import { StoreDialog } from "@/components/market/StoreDialog";
import { Chip } from "@/components/system/Chip";
import { Field, fieldClass } from "@/components/system/Field";
import { SystemError } from "@/components/system/SystemError";
import { SystemWindow } from "@/components/system/SystemWindow";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { nameKey } from "@/lib/market";
import { getMarketCatalogOpts } from "@/queries/market";
import type { MarketCatalog, Product, Store } from "@/types/market";

export function MarketCatalogPage() {
    const { data, error, isError, refetch } = useQuery(getMarketCatalogOpts);

    return (
        <main className="mx-auto min-h-full max-w-3xl space-y-6 px-4 pb-28 pt-4 sm:px-6">
            <MarketTabs />
            {data ? (
                <Catalog catalog={data} />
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

function Catalog({ catalog }: { catalog: MarketCatalog }) {
    const [search, setSearch] = useState("");
    const [product, setProduct] = useState<Product | null>(null);
    const [store, setStore] = useState<Store | null>(null);
    const products = catalog.products.filter(({ name, category }) =>
        nameKey(`${name} ${category}`).includes(nameKey(search)),
    );

    return (
        <>
            <SystemWindow glow="md" subtitle="Elige uno para comparar sus precios" title="Productos">
                {catalog.products.length > 0 ? (
                    <Field className="mb-4" label="Buscar">
                        {(input) => (
                            <Input
                                {...input}
                                className={fieldClass}
                                onChange={(event) => setSearch(event.target.value)}
                                type="search"
                                value={search}
                            />
                        )}
                    </Field>
                ) : null}
                <CatalogList
                    empty={search ? "Ningún producto coincide." : "Aún no tienes productos."}
                    items={products.map((item) => ({ ...item, detail: item.category }))}
                    linkToPrices
                    onEdit={(id) => setProduct(catalog.products.find((item) => item.id === id) ?? null)}
                />
            </SystemWindow>
            <SystemWindow glow="none" subtitle="Donde compras o ves precios" title="Tiendas">
                <CatalogList
                    empty="Aún no tienes tiendas."
                    items={catalog.stores}
                    onEdit={(id) => setStore(catalog.stores.find((item) => item.id === id) ?? null)}
                />
            </SystemWindow>
            {product ? (
                <ProductDialog
                    onClose={() => setProduct(null)}
                    product={product}
                    products={catalog.products}
                />
            ) : null}
            {store ? <StoreDialog onClose={() => setStore(null)} store={store} /> : null}
        </>
    );
}

interface CatalogListProps {
    items: Array<{ id: string; name: string; archived: boolean; detail?: string }>;
    empty: string;
    /** Set for products, whose name opens their prices. */
    linkToPrices?: boolean;
    onEdit: (id: string) => void;
}

function CatalogList({ items, empty, linkToPrices = false, onEdit }: CatalogListProps) {
    if (items.length === 0) {
        return <p className="py-4 text-center text-muted-foreground">{empty}</p>;
    }
    return (
        <ul className="divide-y divide-primary/20">
            {items.map((item) => (
                <li className="flex items-center justify-between gap-3 py-1.5" key={item.id}>
                    <div className="min-w-0">
                        {linkToPrices ? (
                            <Link
                                className="flex min-h-11 items-center break-words rounded-sm font-semibold text-foreground underline-offset-4 outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50"
                                params={{ id: item.id }}
                                to="/market/products/$id"
                            >
                                {item.name}
                            </Link>
                        ) : (
                            <p className="break-words font-semibold text-foreground">{item.name}</p>
                        )}
                        {item.detail ? (
                            <p className="text-sm text-muted-foreground">{item.detail}</p>
                        ) : null}
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                        {item.archived ? <Chip tone="muted">Archivado</Chip> : null}
                        <Button
                            aria-label={`Editar ${item.name}`}
                            className="size-11"
                            onClick={() => onEdit(item.id)}
                            size="icon"
                            type="button"
                            variant="ghost"
                        >
                            <SquarePen aria-hidden />
                        </Button>
                    </div>
                </li>
            ))}
        </ul>
    );
}
