import { useDeferredValue, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { ChoiceGroup, Field, fieldClass } from "@/components/system/Field";
import { FormError } from "@/components/system/FormError";
import { SubmitButton } from "@/components/system/SubmitButton";
import { SystemDialog } from "@/components/system/SystemDialog";
import { Input } from "@/components/ui/input";
import { ApiError } from "@/lib/api";
import { accessLevelOptions } from "@/lib/sharing";
import { searchSharingUsersOpts, useCreateGrant } from "@/queries/sharing";
import type { SharingAccessLevel } from "@/types/sharing";

export function ShareDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
    return (
        <SystemDialog
            description="Elige a la persona y lo que puede hacer."
            onOpenChange={(next) => (next ? undefined : onClose())}
            open={open}
            title="Nuevo aliado"
        >
            <ShareForm onClose={onClose} />
        </SystemDialog>
    );
}

function ShareForm({ onClose }: { onClose: () => void }) {
    const [query, setQuery] = useState("");
    const [userId, setUserId] = useState("");
    const [level, setLevel] = useState<SharingAccessLevel>("view");
    const createGrant = useCreateGrant();
    const searchText = useDeferredValue(query.trim());
    const isSearching = searchText.length >= 2;
    const search = useQuery(searchSharingUsersOpts(searchText));
    const users = isSearching ? (search.data ?? []) : [];
    const chosen = users.find((user) => user.id === userId);

    const share = () => {
        if (!chosen) {
            return;
        }
        createGrant.mutate(
            { grantee_user_id: chosen.id, access_level: level },
            {
                onSuccess: () => {
                    toast.success(`Compartes tus misiones con ${chosen.fullname || chosen.username}.`);
                    onClose();
                },
            },
        );
    };

    return (
        <form
            className="space-y-4"
            onSubmit={(event) => {
                event.preventDefault();
                share();
            }}
        >
            <Field
                error={search.error?.message}
                hint={searchHint(isSearching, search.isFetching, users.length)}
                label="Buscar persona"
            >
                {(control) => (
                    <Input
                        {...control}
                        autoCapitalize="none"
                        autoComplete="off"
                        className={fieldClass}
                        onChange={(event) => setQuery(event.target.value)}
                        placeholder="Usuario, nombre o correo completo"
                        type="search"
                        value={query}
                    />
                )}
            </Field>
            {users.length > 0 ? (
                <ChoiceGroup
                    className="grid-cols-1"
                    label="Persona"
                    onChange={setUserId}
                    options={users.map((user) => ({
                        value: user.id,
                        label: user.fullname || user.username,
                        hint: `@${user.username}`,
                    }))}
                    value={userId}
                />
            ) : null}
            <ChoiceGroup
                className="grid-cols-1"
                label="Nivel de acceso"
                onChange={setLevel}
                options={accessLevelOptions}
                value={level}
            />
            <FormError message={createGrant.error ? shareError(createGrant.error) : undefined} />
            <SubmitButton className="w-full" disabled={!chosen} pending={createGrant.isPending}>
                Compartir misiones
            </SubmitButton>
        </form>
    );
}

function searchHint(isSearching: boolean, isFetching: boolean, count: number) {
    if (!isSearching) return "Escribe al menos 2 letras.";
    if (count > 0) return undefined;
    return isFetching ? "Buscando…" : "Nadie coincide con esa búsqueda.";
}

function shareError(error: Error) {
    return error instanceof ApiError && error.code === "active_grant_exists"
        ? "Ya compartes tus misiones con esta persona. Cambia su acceso en la lista de aliados."
        : error.message;
}
