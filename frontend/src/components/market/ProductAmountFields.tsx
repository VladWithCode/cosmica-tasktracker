import type { ReactNode } from "react";
import type { UseFormRegisterReturn } from "react-hook-form";
import { CategoryInput } from "@/components/market/CategoryInput";
import { Combobox } from "@/components/system/Combobox";
import { Field, fieldClass, selectClass } from "@/components/system/Field";
import { Input } from "@/components/ui/input";
import { sizeUnitKeys, sizeUnits } from "@/lib/market";
import { sizeForProduct, type ProductAmountValues } from "@/lib/schemas/ticketForm";
import { cn } from "@/lib/utils";
import type { Product } from "@/types/market";

type RegisteredField = "category" | "packages" | "sizeAmount" | "sizeUnit";

interface ProductAmountFieldsProps {
    label: string;
    products: Product[];
    values: ProductAmountValues;
    errors: Partial<Record<keyof ProductAmountValues, { message?: string }>> | undefined;
    inputs: Record<RegisteredField, UseFormRegisterReturn>;
    newProductHint: string;
    /** Next to the product, such as a button to remove it. */
    action?: ReactNode;
    /** One more field beside the size. */
    children?: ReactNode;
    onPick: (values: Partial<ProductAmountValues>) => void;
}

/** Picks a product, or names a new one, and says how much of it. */
export function ProductAmountFields({
    label,
    products,
    values,
    errors,
    inputs,
    newProductHint,
    action,
    children,
    onPick,
}: ProductAmountFieldsProps) {
    const isNewProduct = values.productName !== "" && values.productId === "";
    // The unit of a saved product is fixed, so only its own sizes make sense.
    const fixedUnit = values.productId && values.sizeUnit ? sizeUnits[values.sizeUnit].unit : null;
    const units = sizeUnitKeys.filter((key) => !fixedUnit || sizeUnits[key].unit === fixedUnit);

    const chooseProduct = (id: string) => {
        const product = products.find((option) => option.id === id);
        if (product) {
            onPick({
                productId: product.id,
                productName: product.name,
                category: product.category,
                ...sizeForProduct(product),
            });
        }
    };

    return (
        <>
            <div className="flex items-start gap-2">
                <Field className="min-w-0 flex-1" error={errors?.productName?.message} label={label}>
                    {(input) => (
                        <Combobox
                            control={input}
                            label={label}
                            onCreate={(name) => onPick({ productId: "", productName: name, category: "" })}
                            onSelect={chooseProduct}
                            options={products}
                            placeholder="Elige o agrega"
                            searchPlaceholder="Buscar producto"
                            selectedId={values.productId}
                            selectedName={values.productName}
                        />
                    )}
                </Field>
                {action}
            </div>
            {isNewProduct ? (
                <Field
                    error={errors?.category?.message}
                    hint={newProductHint}
                    label="Categoría (opcional)"
                >
                    {(input) => <CategoryInput {...input} {...inputs.category} products={products} />}
                </Field>
            ) : null}
            <div
                className={cn(
                    "grid grid-cols-[4.5rem_minmax(0,1fr)] gap-3",
                    children && "sm:grid-cols-[4.5rem_minmax(0,1fr)_minmax(0,1fr)]",
                )}
            >
                <Field error={errors?.packages?.message} label="Paquetes">
                    {(input) => (
                        <Input {...input} {...inputs.packages} className={fieldClass} inputMode="numeric" />
                    )}
                </Field>
                <Field
                    error={errors?.sizeAmount?.message ?? errors?.sizeUnit?.message}
                    label="Contenido de cada uno"
                >
                    {(input) => (
                        <div className="flex gap-2">
                            <Input
                                {...input}
                                {...inputs.sizeAmount}
                                className={fieldClass}
                                inputMode="decimal"
                            />
                            <select
                                {...inputs.sizeUnit}
                                aria-invalid={Boolean(errors?.sizeUnit)}
                                aria-label={`Unidad de ${label.toLowerCase()}`}
                                className={cn(selectClass, "w-20 shrink-0")}
                            >
                                {fixedUnit ? null : <option value="">—</option>}
                                {units.map((key) => (
                                    <option key={key} value={key}>
                                        {sizeUnits[key].label}
                                    </option>
                                ))}
                            </select>
                        </div>
                    )}
                </Field>
                {children}
            </div>
        </>
    );
}
