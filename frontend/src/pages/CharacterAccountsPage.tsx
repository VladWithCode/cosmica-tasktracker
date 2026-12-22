import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { RotateCcw, Upload } from "lucide-react";
import { AssignModelDialog } from "@/components/character/AssignModelDialog";
import { Avatar } from "@/components/system/Avatar";
import { ConfirmDialog } from "@/components/system/ConfirmDialog";
import { Field, fieldClass } from "@/components/system/Field";
import { SystemError } from "@/components/system/SystemError";
import { SystemWindow } from "@/components/system/SystemWindow";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatFileSize } from "@/lib/characterModels";
import { accountName, getCharacterAccountsOpts, useRemoveModel } from "@/queries/characters";
import type { CharacterAccount } from "@/types/character";

export function CharacterAccountsPage() {
    const { data: accounts, error, refetch } = useQuery(getCharacterAccountsOpts);
    const [search, setSearch] = useState("");
    const [assigning, setAssigning] = useState<CharacterAccount | null>(null);
    const [removing, setRemoving] = useState<CharacterAccount | null>(null);
    const remove = useRemoveModel();

    const found = (accounts ?? []).filter((account) => matches(account, search));

    return (
        <main className="mx-auto min-h-full max-w-3xl px-4 pb-28 pt-6 sm:px-6">
            {error ? <SystemError message={error.message} onRetry={() => void refetch()} /> : null}
            {!accounts && !error ? (
                <div
                    aria-label="Cargando datos del Sistema"
                    className="h-56 animate-pulse rounded-sm border border-primary/25 bg-card"
                    role="status"
                />
            ) : null}
            {accounts && !error ? (
                <SystemWindow subtitle="Elige el modelo 3D de cada jugador" title="Personajes">
                    <div className="space-y-4">
                        <Field label="Buscar jugador">
                            {(control) => (
                                <Input
                                    {...control}
                                    autoCapitalize="none"
                                    autoComplete="off"
                                    className={fieldClass}
                                    onChange={(event) => setSearch(event.target.value)}
                                    placeholder="Nombre o usuario"
                                    type="search"
                                    value={search}
                                />
                            )}
                        </Field>
                        {found.length > 0 ? (
                            <ul className="space-y-2">
                                {found.map((account) => (
                                    <AccountRow
                                        account={account}
                                        key={account.id}
                                        onAssign={() => setAssigning(account)}
                                        onRemove={() => setRemoving(account)}
                                    />
                                ))}
                            </ul>
                        ) : (
                            <p className="py-4 text-center text-sm text-muted-foreground">
                                Nadie coincide con esa búsqueda.
                            </p>
                        )}
                    </div>
                </SystemWindow>
            ) : null}
            <AssignModelDialog account={assigning} onClose={() => setAssigning(null)} />
            <ConfirmDialog
                confirmLabel="Quitar modelo"
                description={
                    removing
                        ? `${accountName(removing)} volverá al personaje estándar. El archivo se borra del Sistema.`
                        : ""
                }
                onConfirm={() => {
                    if (removing) {
                        remove.mutate(removing, { onSettled: () => setRemoving(null) });
                    }
                }}
                onOpenChange={(open) => (open ? undefined : setRemoving(null))}
                open={removing !== null}
                pending={remove.isPending}
                title="Quitar modelo"
                variant="alert"
            />
        </main>
    );
}

interface AccountRowProps {
    account: CharacterAccount;
    onAssign: () => void;
    onRemove: () => void;
}

function AccountRow({ account, onAssign, onRemove }: AccountRowProps) {
    const name = accountName(account);

    return (
        <li className="flex items-center gap-3 rounded-sm border border-primary/25 p-2">
            <Avatar name={name} />
            <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-foreground">
                    {name}{" "}
                    <span className="text-sm font-normal text-muted-foreground">
                        @{account.username}
                    </span>
                </p>
                <p className="truncate text-sm text-muted-foreground">
                    {account.model
                        ? `${account.model.filename} · ${formatFileSize(account.model.size_bytes)}`
                        : "Personaje estándar"}
                </p>
            </div>
            <Button
                aria-label={`Asignar modelo a ${name}`}
                className="w-11 px-0"
                onClick={onAssign}
                size="touch"
                type="button"
                variant="outline"
            >
                <Upload aria-hidden />
            </Button>
            {account.model ? (
                <Button
                    aria-label={`Quitar modelo a ${name}`}
                    className="w-11 px-0 text-destructive"
                    onClick={onRemove}
                    size="touch"
                    type="button"
                    variant="outline"
                >
                    <RotateCcw aria-hidden />
                </Button>
            ) : null}
        </li>
    );
}

function matches({ fullname, username }: CharacterAccount, search: string) {
    const text = search.trim().toLowerCase();
    return fullname.toLowerCase().includes(text) || username.toLowerCase().includes(text);
}
