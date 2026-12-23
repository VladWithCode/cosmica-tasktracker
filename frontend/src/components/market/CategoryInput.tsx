import { useId, type ComponentProps } from "react";
import { fieldClass } from "@/components/system/Field";
import { Input } from "@/components/ui/input";
import { suggestedCategories } from "@/lib/market";
import type { Product } from "@/types/market";

interface CategoryInputProps extends ComponentProps<typeof Input> {
    products: Product[];
}

/** Free text that suggests the categories already in use. */
export function CategoryInput({ products, ...props }: CategoryInputProps) {
    const listId = useId();
    const categories = [
        ...new Set([...products.map(({ category }) => category), ...suggestedCategories]),
    ].filter(Boolean);

    return (
        <>
            <Input {...props} autoComplete="off" className={fieldClass} list={listId} />
            <datalist id={listId}>
                {categories.map((category) => (
                    <option key={category} value={category} />
                ))}
            </datalist>
        </>
    );
}
