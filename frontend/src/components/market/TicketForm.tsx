import { useEffect } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Trash2 } from "lucide-react";
import { Controller, useFieldArray, useForm, useWatch, type Control, type UseFormReturn } from "react-hook-form";
import { CategoryInput } from "@/components/market/CategoryInput";
import { Combobox } from "@/components/system/Combobox";
import {
    ChoiceGroup,
    Field,
    fieldClass,
    FormSection,
    selectClass,
} from "@/components/system/Field";
import { FormError } from "@/components/system/FormError";
import { SubmitButton } from "@/components/system/SubmitButton";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { todayDateString } from "@/lib/date";
import { formatMoney, formatUnitPrice, sizeUnitKeys, sizeUnits } from "@/lib/market";
import {
    emptyTicketItem,
    maxTicketItems,
    readTicketLine,
    sizeForProduct,
    ticketFormSchema,
    ticketFormTotal,
    type TicketFormValues,
} from "@/lib/schemas/ticketForm";
import { cn } from "@/lib/utils";
import type { MarketCatalog, Product } from "@/types/market";

const kindOptions = [
    { value: "purchase", label: "Compra", hint: "Cuenta como gasto" },
    { value: "price_check", label: "Solo precios", hint: "Los viste, no compraste" },
] as const;

interface TicketFormProps {
    catalog: MarketCatalog;
    defaultValues: TicketFormValues;
    submitLabel: string;
    cancelLabel: string;
    pending: boolean;
    error: string | undefined;
    /** Called with every edit, so the caller can keep a draft. */
    onChange?: (values: TicketFormValues) => void;
    onCancel: () => void;
    onSubmit: (values: TicketFormValues) => void;
}

export function TicketForm({
    catalog,
    defaultValues,
    submitLabel,
    cancelLabel,
    pending,
    error,
    onChange,
    onCancel,
    onSubmit,
}: TicketFormProps) {
    const form = useForm<TicketFormValues>({
        defaultValues,
        mode: "onTouched",
        resolver: zodResolver(ticketFormSchema),
    });
    const {
        control,
        formState: { errors },
        getValues,
        handleSubmit,
        register,
        setValue,
        watch,
    } = form;
    const { append, fields, remove } = useFieldArray({ control, name: "items" });
    const storeId = useWatch({ control, name: "storeId" });
    const storeName = useWatch({ control, name: "storeName" });

    useEffect(() => {
        if (!onChange) {
            return;
        }
        const subscription = watch(() => onChange(structuredClone(getValues())));
        return () => subscription.unsubscribe();
    }, [getValues, onChange, watch]);

    const chooseStore = (id: string, name: string) => {
        setValue("storeId", id);
        setValue("storeName", name, { shouldValidate: true });
    };

    return (
        <form className="space-y-5" noValidate onSubmit={handleSubmit(onSubmit)}>
            <Controller
                control={control}
                name="kind"
                render={({ field }) => (
                    <ChoiceGroup
                        label="Tipo"
                        onChange={field.onChange}
                        options={kindOptions}
                        value={field.value}
                    />
                )}
            />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field error={errors.storeName?.message} label="Tienda">
                    {(input) => (
                        <Combobox
                            control={input}
                            label="Tienda"
                            onCreate={(name) => chooseStore("", name)}
                            onSelect={(id) =>
                                chooseStore(id, catalog.stores.find((store) => store.id === id)?.name ?? "")
                            }
                            options={catalog.stores}
                            placeholder="Elige o agrega"
                            searchPlaceholder="Buscar tienda"
                            selectedId={storeId}
                            selectedName={storeName}
                        />
                    )}
                </Field>
                <Field error={errors.date?.message} label="Fecha">
                    {(input) => (
                        <Input
                            {...input}
                            {...register("date")}
                            className={fieldClass}
                            max={todayDateString()}
                            type="date"
                        />
                    )}
                </Field>
            </div>

            <FormSection title="Productos">
                <ol className="space-y-3">
                    {fields.map((field, index) => (
                        <li key={field.id}>
                            <TicketLine
                                form={form}
                                index={index}
                                onRemove={fields.length > 1 ? () => remove(index) : undefined}
                                products={catalog.products}
                            />
                        </li>
                    ))}
                </ol>
                <Button
                    className="w-full"
                    disabled={fields.length >= maxTicketItems}
                    onClick={() => append(emptyTicketItem(), { shouldFocus: false })}
                    size="touch"
                    type="button"
                    variant="outline"
                >
                    <Plus aria-hidden />
                    Agregar otro producto
                </Button>
            </FormSection>

            <TicketTotal control={control} />
            <FormError message={error} />
            <div className="flex flex-wrap justify-end gap-2">
                <Button disabled={pending} onClick={onCancel} size="touch" type="button" variant="outline">
                    {cancelLabel}
                </Button>
                <SubmitButton pending={pending}>{submitLabel}</SubmitButton>
            </div>
        </form>
    );
}

interface TicketLineProps {
    form: UseFormReturn<TicketFormValues>;
    index: number;
    products: Product[];
    onRemove: (() => void) | undefined;
}

function TicketLine({ form, index, products, onRemove }: TicketLineProps) {
    const {
        control,
        formState: { errors },
        register,
        setValue,
    } = form;
    const path = `items.${index}` as const;
    const item = useWatch({ control, name: path });
    const itemErrors = errors.items?.[index];
    const number = index + 1;
    const isNewProduct = item.productName !== "" && item.productId === "";
    // The unit of a saved product is fixed, so only its own sizes make sense.
    const fixedUnit = item.productId && item.sizeUnit ? sizeUnits[item.sizeUnit].unit : null;
    const units = sizeUnitKeys.filter((key) => !fixedUnit || sizeUnits[key].unit === fixedUnit);
    const line = readTicketLine(item);

    const chooseProduct = (id: string) => {
        const product = products.find((option) => option.id === id);
        if (!product) {
            return;
        }
        const size = sizeForProduct(product);
        setValue(`${path}.productId`, product.id);
        setValue(`${path}.category`, product.category);
        setValue(`${path}.sizeUnit`, size.sizeUnit);
        setValue(`${path}.sizeAmount`, size.sizeAmount);
        setValue(`${path}.productName`, product.name, { shouldValidate: true });
    };
    const createProduct = (name: string) => {
        setValue(`${path}.productId`, "");
        setValue(`${path}.category`, "");
        setValue(`${path}.productName`, name, { shouldValidate: true });
    };

    return (
        <fieldset className="space-y-3 rounded-sm border border-primary/25 p-3">
            <legend className="sr-only">Producto {number}</legend>
            <div className="flex items-start gap-2">
                <Field
                    className="min-w-0 flex-1"
                    error={itemErrors?.productName?.message}
                    label={`Producto ${number}`}
                >
                    {(input) => (
                        <Combobox
                            control={input}
                            label={`Producto ${number}`}
                            onCreate={createProduct}
                            onSelect={chooseProduct}
                            options={products}
                            placeholder="Elige o agrega"
                            searchPlaceholder="Buscar producto"
                            selectedId={item.productId}
                            selectedName={item.productName}
                        />
                    )}
                </Field>
                {onRemove ? (
                    <Button
                        aria-label={`Quitar producto ${number}`}
                        className="mt-6.5 size-11 hover:text-destructive"
                        onClick={onRemove}
                        size="icon"
                        type="button"
                        variant="ghost"
                    >
                        <Trash2 aria-hidden />
                    </Button>
                ) : null}
            </div>
            {isNewProduct ? (
                <Field
                    error={itemErrors?.category?.message}
                    hint="Producto nuevo. Se guarda junto con el ticket."
                    label="Categoría (opcional)"
                >
                    {(input) => (
                        <CategoryInput {...input} {...register(`${path}.category`)} products={products} />
                    )}
                </Field>
            ) : null}
            <div className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-3 sm:grid-cols-[4.5rem_minmax(0,1fr)_minmax(0,1fr)]">
                <Field error={itemErrors?.packages?.message} label="Paquetes">
                    {(input) => (
                        <Input
                            {...input}
                            {...register(`${path}.packages`)}
                            className={fieldClass}
                            inputMode="numeric"
                        />
                    )}
                </Field>
                <Field
                    error={itemErrors?.sizeAmount?.message ?? itemErrors?.sizeUnit?.message}
                    label="Contenido de cada uno"
                >
                    {(input) => (
                        <div className="flex gap-2">
                            <Input
                                {...input}
                                {...register(`${path}.sizeAmount`)}
                                className={fieldClass}
                                inputMode="decimal"
                            />
                            <select
                                {...register(`${path}.sizeUnit`)}
                                aria-invalid={Boolean(itemErrors?.sizeUnit)}
                                aria-label={`Unidad del producto ${number}`}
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
                <Field
                    className="col-span-2 sm:col-span-1"
                    error={itemErrors?.total?.message}
                    label="Importe total"
                >
                    {(input) => (
                        <Input
                            {...input}
                            {...register(`${path}.total`)}
                            className={fieldClass}
                            inputMode="decimal"
                            placeholder="$"
                        />
                    )}
                </Field>
            </div>
            <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-1">
                <Controller
                    control={control}
                    name={`${path}.isOffer`}
                    render={({ field }) => (
                        <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-semibold text-foreground">
                            <Checkbox
                                checked={field.value}
                                onCheckedChange={(checked) => field.onChange(checked === true)}
                            />
                            Era una oferta
                        </label>
                    )}
                />
                <p aria-live="polite" className="text-sm tabular-nums text-muted-foreground">
                    {line ? formatUnitPrice(line) : null}
                </p>
            </div>
        </fieldset>
    );
}

function TicketTotal({ control }: { control: Control<TicketFormValues> }) {
    const items = useWatch({ control, name: "items" });
    const kind = useWatch({ control, name: "kind" });

    if (kind === "price_check") {
        return null;
    }
    return (
        <p className="flex items-baseline justify-between gap-3 border-t border-primary/20 pt-4">
            <span className="text-sm font-semibold text-foreground">Total del ticket</span>
            <span className="text-2xl font-bold tabular-nums text-foreground">
                {formatMoney(ticketFormTotal(items))}
            </span>
        </p>
    );
}
