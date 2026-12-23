import { useState } from "react";
import { CatalogItemForm } from "@/components/market/CatalogItemForm";
import { CategoryInput } from "@/components/market/CategoryInput";
import { Field, fieldClass, selectClass } from "@/components/system/Field";
import { Input } from "@/components/ui/input";
import { productUnitLabels } from "@/lib/market";
import { cn } from "@/lib/utils";
import { useUpdateProduct } from "@/queries/market";
import type { Product, ProductUnit } from "@/types/market";

interface ProductDialogProps {
    product: Product;
    /** For the category suggestions. */
    products: Product[];
    onClose: () => void;
}

export function ProductDialog({ product, products, onClose }: ProductDialogProps) {
    const update = useUpdateProduct();
    const [name, setName] = useState(product.name);
    const [category, setCategory] = useState(product.category);
    const [unit, setUnit] = useState(product.unit);
    const [archived, setArchived] = useState(product.archived);
    const hasPrices = product.last_size !== null;

    return (
        <CatalogItemForm
            archived={archived}
            error={update.error?.message}
            id={product.id}
            inUse={hasPrices}
            onArchivedChange={setArchived}
            onClose={onClose}
            onSubmit={() =>
                update.mutate(
                    { id: product.id, input: { name, unit, category, archived } },
                    { onSuccess: onClose },
                )
            }
            pending={update.isPending}
            section="products"
            title="Editar producto"
        >
            <Field label="Nombre">
                {(input) => (
                    <Input
                        {...input}
                        autoComplete="off"
                        className={fieldClass}
                        maxLength={120}
                        onChange={(event) => setName(event.target.value)}
                        value={name}
                    />
                )}
            </Field>
            <Field label="Categoría (opcional)">
                {(input) => (
                    <CategoryInput
                        {...input}
                        maxLength={60}
                        onChange={(event) => setCategory(event.target.value)}
                        products={products}
                        value={category}
                    />
                )}
            </Field>
            <Field
                hint={hasPrices ? "No puede cambiar porque ya tiene precios." : undefined}
                label="Se mide en"
            >
                {(input) => (
                    <select
                        {...input}
                        className={cn(selectClass, "disabled:opacity-50")}
                        disabled={hasPrices}
                        onChange={(event) => setUnit(event.target.value as ProductUnit)}
                        value={unit}
                    >
                        {Object.entries(productUnitLabels).map(([value, label]) => (
                            <option key={value} value={value}>
                                {label}
                            </option>
                        ))}
                    </select>
                )}
            </Field>
        </CatalogItemForm>
    );
}
