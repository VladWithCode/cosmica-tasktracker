import { useQuery } from "@tanstack/react-query";
import { getSharedWithMeOpts } from "@/queries/sharing";
import { useOwnerStore } from "@/stores/owner";
import type { SharingGrant } from "@/types/sharing";

export interface OwnerAccess {
    ownerId: string | null;
    name: string | null;
    canCreate: boolean;
    canEdit: boolean;
    canPing: boolean;
}

const selfAccess: OwnerAccess = {
    ownerId: null,
    name: null,
    canCreate: true,
    canEdit: true,
    canPing: false,
};

export function ownerName(grant: SharingGrant): string {
    return grant.owner_fullname || grant.owner_username || "Aliado";
}

/** Falls back to the user's own tasks when the grant was revoked. */
export function accessForOwner(ownerId: string | null, grants: SharingGrant[]): OwnerAccess {
    const grant = grants.find((item) => item.owner_user_id === ownerId && item.can_view);
    if (!grant) {
        return selfAccess;
    }
    return {
        ownerId: grant.owner_user_id,
        name: ownerName(grant),
        canCreate: grant.can_create,
        canEdit: grant.can_edit_tasks,
        canPing: grant.can_ping,
    };
}

/** Access to the tasks of a given person. `null` until the grants are known. */
export function useAccessForUser(userId: string): OwnerAccess | null {
    const { data: grants } = useQuery(getSharedWithMeOpts);
    return grants ? accessForOwner(userId, grants) : null;
}

export function useOwnerAccess(): OwnerAccess {
    const ownerId = useOwnerStore((state) => state.ownerId);
    const { data: grants } = useQuery(getSharedWithMeOpts);
    return accessForOwner(ownerId, grants ?? []);
}
