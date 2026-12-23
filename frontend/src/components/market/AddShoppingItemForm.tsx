import { zodResolver } from "@hookform/resolvers/zod";
import { Plus } from "lucide-react";
import { useForm, useWatch } from "react-hook-form";
import { ProductAmountFields } from "@/components/market/ProductAmountFields";
import { FormError } from "@/components/system/FormError";
import { SubmitButton } from "@/components/system/SubmitButton";
import {
    emptyProductAmount,
    productAmountSchema,
    toProductAmountInput,
    type ProductAmountValues,
} from "@/lib/schemas/ticketForm";
import { useAddShoppingItem } from "@/queries/market";
import type { Product } from "@/types/market";

export function AddShoppingItemForm({ products }: { products: Product[] }) {
    const addItem = useAddShoppingItem();
    const {
        control,
        formState: { errors },
        handleSubmit,
        register,
        reset,
        setValue,
        trigger,
    } = useForm<ProductAmountValues>({
        defaultValues: emptyProductAmount,
        mode: "onTouched",
        resolver: zodResolver(productAmountSchema),
    });
    const values = useWatch({ control }) as ProductAmountValues;

    const pick = (picked: Partial<ProductAmountValues>) => {
        for (const key of Object.keys(picked) as Array<keyof ProductAmountValues>) {
            setValue(key, picked[key]!);
        }
        void trigger("productName");
    };

    return (
        <form
            className="space-y-3"
            noValidate
            onSubmit={handleSubmit((input) =>
                addItem.mutate(toProductAmountInput(input), { onSuccess: () => reset() }),
            )}
        >
            <ProductAmountFields
                errors={errors}
                inputs={{
                    category: register("category"),
                    packages: register("packages"),
                    sizeAmount: register("sizeAmount"),
                    sizeUnit: register("sizeUnit"),
                }}
                label="Producto"
                newProductHint="Producto nuevo. Se guarda junto con la lista."
                onPick={pick}
                products={products}
                values={values}
            />
            <FormError message={addItem.error?.message} />
            <SubmitButton className="w-full" pending={addItem.isPending}>
                {addItem.isPending ? null : <Plus aria-hidden />}
                Agregar a la lista
            </SubmitButton>
        </form>
    );
}
