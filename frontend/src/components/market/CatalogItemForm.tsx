import type { FormEvent, ReactNode } from "react";
import { SwitchField } from "@/components/system/Field";
import { FormError } from "@/components/system/FormError";
import { SubmitButton } from "@/components/system/SubmitButton";
import { SystemDialog } from "@/components/system/SystemDialog";
import { Button } from "@/components/ui/button";
import { useDeleteCatalogItem } from "@/queries/market";

interface CatalogItemFormProps {
    id: string;
    section: "stores" | "products";
    title: string;
    /** Items with tickets can only be archived. */
    inUse: boolean;
    archived: boolean;
    pending: boolean;
    error: string | undefined;
    children: ReactNode;
    onArchivedChange: (archived: boolean) => void;
    onClose: () => void;
    onSubmit: () => void;
}

/** The dialog that stores and products share around their own fields. */
export function CatalogItemForm({
    id,
    section,
    title,
    inUse,
    archived,
    pending,
    error,
    children,
    onArchivedChange,
    onClose,
    onSubmit,
}: CatalogItemFormProps) {
    const remove = useDeleteCatalogItem(section);
    const isBusy = pending || remove.isPending;

    const submit = (event: FormEvent) => {
        event.preventDefault();
        onSubmit();
    };

    return (
        <SystemDialog
            description="Los cambios se ven en todos tus tickets."
            onOpenChange={(open) => (open || isBusy ? undefined : onClose())}
            open
            title={title}
        >
            <form className="space-y-4" noValidate onSubmit={submit}>
                {children}
                <SwitchField
                    checked={archived}
                    hint="Deja de sugerirse, pero conserva su historial."
                    label="Archivar"
                    onChange={onArchivedChange}
                />
                <FormError message={error} />
                <div className="flex flex-wrap justify-end gap-2">
                    {inUse ? null : (
                        <Button
                            className="mr-auto"
                            disabled={isBusy}
                            onClick={() => remove.mutate(id, { onSuccess: onClose })}
                            size="touch"
                            type="button"
                            variant="outline-destructive"
                        >
                            Eliminar
                        </Button>
                    )}
                    <Button disabled={isBusy} onClick={onClose} size="touch" type="button" variant="outline">
                        Cancelar
                    </Button>
                    <SubmitButton disabled={remove.isPending} pending={pending}>
                        Guardar
                    </SubmitButton>
                </div>
            </form>
        </SystemDialog>
    );
}
