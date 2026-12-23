import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { ReceiptText, X } from "lucide-react";
import { AddShoppingItemForm } from "@/components/market/AddShoppingItemForm";
import { MarketTabs } from "@/components/market/MarketTabs";
import { ShoppingPlanWindow } from "@/components/market/ShoppingPlanWindow";
import { SystemError } from "@/components/system/SystemError";
import { SystemWindow } from "@/components/system/SystemWindow";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { todayDateString } from "@/lib/date";
import { formatMoney, formatSize, newId } from "@/lib/market";
import { addToTicketForm, emptyTicketForm } from "@/lib/schemas/ticketForm";
import { planShopping, type ItemEstimate } from "@/lib/shoppingPlan";
import { cn } from "@/lib/utils";
import {
    getMarketCatalogOpts,
    getShoppingListOpts,
    useCheckShoppingItem,
    useRemoveShoppingItem,
} from "@/queries/market";
import { useTicketDraftStore } from "@/stores/ticketDraft";
import type { Product, ShoppingItem, ShoppingList } from "@/types/market";

export function ShoppingListPage({ userId }: { userId: string }) {
    const list = useQuery(getShoppingListOpts);
    const catalog = useQuery(getMarketCatalogOpts);
    const error = list.error ?? catalog.error;

    return (
        <main className="mx-auto min-h-full max-w-3xl space-y-6 px-4 pb-28 pt-4 sm:px-6">
            <MarketTabs />
            {list.data && catalog.data ? (
                <List list={list.data} products={catalog.data.products} userId={userId} />
            ) : error ? (
                <SystemError
                    message={error.message}
                    onRetry={() => void Promise.all([list.refetch(), catalog.refetch()])}
                />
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

interface ListProps {
    list: ShoppingList;
    products: Product[];
    userId: string;
}

function List({ list, products, userId }: ListProps) {
    const navigate = useNavigate();
    const plan = planShopping(list, todayDateString());
    const checked = list.items.filter((item) => item.checked);

    /** An unsaved ticket is kept: the checked products are added to it. */
    const registerPurchase = () => {
        const { draft, setDraft } = useTicketDraftStore.getState();
        const current =
            draft?.userId === userId ? draft : { id: newId(), userId, values: emptyTicketForm() };
        setDraft({ ...current, values: addToTicketForm(current.values, checked) });
        void navigate({ to: "/market/new" });
    };

    return (
        <>
            <SystemWindow glow="md" subtitle="Marca lo que ya tomaste y registra la compra" title="Lista">
                {list.items.length > 0 ? (
                    <ul className="mb-5 divide-y divide-primary/20 border-b border-primary/20">
                        {list.items.map((item) => (
                            <li key={item.product_id}>
                                <ListRow estimate={plan.estimates.get(item.product_id)} item={item} />
                            </li>
                        ))}
                    </ul>
                ) : (
                    <p className="mb-5 text-center text-muted-foreground">
                        Tu lista está vacía. Agrega lo que te hace falta.
                    </p>
                )}
                {checked.length > 0 ? (
                    <Button className="mb-5 w-full" onClick={registerPurchase} size="touch" type="button">
                        <ReceiptText aria-hidden />
                        Registrar compra ({checked.length})
                    </Button>
                ) : null}
                <AddShoppingItemForm products={products} />
            </SystemWindow>
            {plan.single.length > 0 ? <ShoppingPlanWindow plan={plan} /> : null}
        </>
    );
}

function ListRow({ item, estimate }: { item: ShoppingItem; estimate: ItemEstimate | undefined }) {
    const check = useCheckShoppingItem();
    const remove = useRemoveShoppingItem();

    return (
        <div className="flex items-center gap-2">
            <label className="flex min-h-14 min-w-0 flex-1 cursor-pointer items-center gap-3 py-2">
                <Checkbox
                    checked={item.checked}
                    className="size-5"
                    onCheckedChange={(checked) =>
                        check.mutate({ id: item.product_id, checked: checked === true })
                    }
                />
                <span className="min-w-0">
                    <span
                        className={cn(
                            "block break-words font-semibold text-foreground",
                            item.checked && "text-muted-foreground line-through",
                        )}
                    >
                        {item.product_name}
                    </span>
                    <span className="block text-sm tabular-nums text-muted-foreground">
                        {formatSize(item)} ·{" "}
                        {estimate ? `${formatMoney(estimate.cents)} en ${estimate.storeName}` : "Sin precio aún"}
                    </span>
                </span>
            </label>
            <Button
                aria-label={`Quitar ${item.product_name} de la lista`}
                className="size-11 hover:text-destructive"
                disabled={remove.isPending}
                onClick={() => remove.mutate(item.product_id)}
                size="icon"
                type="button"
                variant="ghost"
            >
                <X aria-hidden />
            </Button>
        </div>
    );
}
