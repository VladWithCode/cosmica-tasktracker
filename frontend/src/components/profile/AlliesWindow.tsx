import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ChevronRight, SquarePen, UserPlus, UserX } from "lucide-react";
import { GrantDialog } from "@/components/profile/GrantDialog";
import { ShareDialog } from "@/components/profile/ShareDialog";
import { Avatar } from "@/components/system/Avatar";
import { FormSection } from "@/components/system/Field";
import { SystemWindow } from "@/components/system/SystemWindow";
import { Button } from "@/components/ui/button";
import { accessLevelLabel } from "@/lib/sharing";
import { cn } from "@/lib/utils";
import { ownerName } from "@/queries/owner";
import {
    getSharedWithMeOpts,
    getSharingGrantsOpts,
    granteeName,
    revokeGrantWithUndo,
} from "@/queries/sharing";
import { useHiddenItemsStore } from "@/stores/hiddenItems";
import type { SharingAccessLevel, SharingGrant } from "@/types/sharing";

const rowClass = "flex items-center gap-3 rounded-sm border border-primary/25 p-2";

export function AlliesWindow() {
    const [isSharing, setIsSharing] = useState(false);
    const [editing, setEditing] = useState<SharingGrant | null>(null);

    return (
        <SystemWindow glow="none" subtitle="Comparte tus misiones" title="Aliados">
            <div className="space-y-4">
                <GivenAccess onEdit={setEditing} />
                <Button
                    className="w-full"
                    onClick={() => setIsSharing(true)}
                    size="touch"
                    type="button"
                >
                    <UserPlus aria-hidden />
                    Compartir con alguien
                </Button>
                <ReceivedAccess />
            </div>
            <ShareDialog onClose={() => setIsSharing(false)} open={isSharing} />
            <GrantDialog grant={editing} onClose={() => setEditing(null)} />
        </SystemWindow>
    );
}

function GivenAccess({ onEdit }: { onEdit: (grant: SharingGrant) => void }) {
    const { data, error, isLoading, refetch } = useQuery(getSharingGrantsOpts);
    const revokedIds = useHiddenItemsStore((state) => state.ids);
    const grants = (data ?? []).filter((grant) => !revokedIds.has(grant.id));

    if (isLoading) {
        return <ListSkeleton />;
    }
    if (error) {
        return <ListError message={error.message} onRetry={() => void refetch()} />;
    }
    if (grants.length === 0) {
        return (
            <p className="text-sm text-muted-foreground">
                Aún no compartes tus misiones con nadie. Elige quién puede verlas o enviarte
                recordatorios.
            </p>
        );
    }

    return (
        <ul className="space-y-2">
            {grants.map((grant) => {
                const name = granteeName(grant);
                return (
                    <li className={rowClass} key={grant.id}>
                        <Person level={grant.access_level} name={name} />
                        <Button
                            aria-label={`Cambiar acceso de ${name}`}
                            className="w-11 px-0"
                            onClick={() => onEdit(grant)}
                            size="touch"
                            type="button"
                            variant="outline"
                        >
                            <SquarePen aria-hidden />
                        </Button>
                        <Button
                            aria-label={`Retirar acceso a ${name}`}
                            className="w-11 px-0 text-destructive"
                            onClick={() => revokeGrantWithUndo(grant)}
                            size="touch"
                            type="button"
                            variant="outline"
                        >
                            <UserX aria-hidden />
                        </Button>
                    </li>
                );
            })}
        </ul>
    );
}

function ReceivedAccess() {
    const { data, error, isLoading, refetch } = useQuery(getSharedWithMeOpts);
    const grants = data ?? [];

    return (
        <FormSection title="Comparten contigo">
            {isLoading ? <ListSkeleton /> : null}
            {error ? <ListError message={error.message} onRetry={() => void refetch()} /> : null}
            {!isLoading && !error && grants.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                    Nadie comparte sus misiones contigo todavía.
                </p>
            ) : null}
            {grants.length > 0 ? (
                <ul className="space-y-2">
                    {grants.map((grant) => (
                        <li key={grant.id}>
                            <Link
                                aria-label={`Ver misiones de ${ownerName(grant)}`}
                                className={cn(
                                    rowClass,
                                    "transition-colors duration-150 hover:bg-secondary",
                                )}
                                params={{ userId: grant.owner_user_id }}
                                to="/shared/$userId"
                            >
                                <Person level={grant.access_level} name={ownerName(grant)} />
                                <ChevronRight
                                    aria-hidden
                                    className="size-5 shrink-0 text-muted-foreground"
                                />
                            </Link>
                        </li>
                    ))}
                </ul>
            ) : null}
        </FormSection>
    );
}

function Person({ level, name }: { level: SharingAccessLevel; name: string }) {
    return (
        <>
            <Avatar name={name} />
            <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold text-foreground">{name}</span>
                <span className="block truncate text-sm text-muted-foreground">
                    {accessLevelLabel(level)}
                </span>
            </span>
        </>
    );
}

function ListSkeleton() {
    return (
        <div
            aria-label="Cargando datos del Sistema"
            className="h-16 animate-pulse rounded-sm bg-muted"
            role="status"
        />
    );
}

function ListError({ message, onRetry }: { message: string; onRetry: () => void }) {
    return (
        <div className="flex flex-wrap items-center justify-between gap-2" role="alert">
            <p className="text-sm font-semibold text-destructive">{message}</p>
            <Button onClick={onRetry} size="touch" type="button" variant="outline">
                Reintentar
            </Button>
        </div>
    );
}
