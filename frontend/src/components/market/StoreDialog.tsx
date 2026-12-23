import { useState } from "react";
import { CatalogItemForm } from "@/components/market/CatalogItemForm";
import { Field, fieldClass } from "@/components/system/Field";
import { Input } from "@/components/ui/input";
import { useUpdateStore } from "@/queries/market";
import type { Store } from "@/types/market";

export function StoreDialog({ store, onClose }: { store: Store; onClose: () => void }) {
    const update = useUpdateStore();
    const [name, setName] = useState(store.name);
    const [archived, setArchived] = useState(store.archived);

    return (
        <CatalogItemForm
            archived={archived}
            error={update.error?.message}
            id={store.id}
            inUse={store.in_use}
            onArchivedChange={setArchived}
            onClose={onClose}
            onSubmit={() =>
                update.mutate({ id: store.id, input: { name, archived } }, { onSuccess: onClose })
            }
            pending={update.isPending}
            section="stores"
            title="Editar tienda"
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
        </CatalogItemForm>
    );
}
