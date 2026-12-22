import { useQuery } from "@tanstack/react-query";
import { ChevronDown, Users } from "lucide-react";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { ownerName, useOwnerAccess } from "@/queries/owner";
import { getSharedWithMeOpts } from "@/queries/sharing";
import { useOwnerStore } from "@/stores/owner";

const SELF = "me";
const itemClass = "min-h-11 rounded-sm text-sm font-medium";

/** Chooses whose tasks are in view. Hidden when nobody shares with the user. */
export function OwnerSwitcher() {
    const access = useOwnerAccess();
    const setOwner = useOwnerStore((state) => state.setOwner);
    const { data: grants = [] } = useQuery(getSharedWithMeOpts);
    const viewable = grants.filter((grant) => grant.can_view);

    if (viewable.length === 0) {
        return null;
    }

    const current = access.name ?? "Mis misiones";

    return (
        <DropdownMenu>
            <DropdownMenuTrigger
                aria-label={`Ver misiones de: ${current}`}
                className={cn(
                    "flex h-11 min-w-11 max-w-40 sm:max-w-60 items-center justify-center gap-2 rounded-sm border px-3 text-sm font-semibold text-primary-text transition-colors duration-150 hover:bg-secondary",
                    access.ownerId ? "border-primary bg-secondary" : "border-primary/40",
                )}
            >
                <Users aria-hidden className="size-5 shrink-0" />
                <span className={cn("truncate", !access.ownerId && "hidden sm:inline")}>
                    {current}
                </span>
                <ChevronDown aria-hidden className="hidden size-4 shrink-0 sm:block" />
            </DropdownMenuTrigger>
            <DropdownMenuContent
                align="end"
                className="min-w-56 rounded-sm border-primary/50 shadow-glow-sm"
            >
                <DropdownMenuRadioGroup
                    onValueChange={(value) => setOwner(value === SELF ? null : value)}
                    value={access.ownerId ?? SELF}
                >
                    <DropdownMenuRadioItem className={itemClass} value={SELF}>
                        Mis misiones
                    </DropdownMenuRadioItem>
                    {viewable.map((grant) => (
                        <DropdownMenuRadioItem
                            className={itemClass}
                            key={grant.id}
                            value={grant.owner_user_id}
                        >
                            <span className="truncate">{ownerName(grant)}</span>
                        </DropdownMenuRadioItem>
                    ))}
                </DropdownMenuRadioGroup>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
