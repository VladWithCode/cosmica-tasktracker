import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toActivity, type ActivityItem } from "@/lib/activity";
import { apiRequest } from "@/lib/api";
import type { NotificationInboxItem, SharingInvitation } from "@/types/sharing";

const POLL_MS = 60_000;

export const activityQueryKey = ["activity"] as const;

const getPingsOpts = queryOptions({
    queryKey: [...activityQueryKey, "pings"] as const,
    queryFn: async () => {
        const data = await apiRequest<{ items: NotificationInboxItem[] }>(
            "/api/v1/notifications/inbox",
            { fallback: "No se pudieron cargar los mensajes." },
        );
        return data.items ?? [];
    },
    refetchInterval: POLL_MS,
    staleTime: 30_000,
});

const getInvitationsOpts = queryOptions({
    queryKey: [...activityQueryKey, "invitations"] as const,
    queryFn: async () => {
        const data = await apiRequest<{ invitations: SharingInvitation[] }>(
            "/api/v1/sharing/invitations",
            { fallback: "No se pudieron cargar las invitaciones." },
        );
        return data.invitations ?? [];
    },
    refetchInterval: POLL_MS,
    staleTime: 30_000,
});

export function useActivity() {
    const pings = useQuery(getPingsOpts);
    const invitations = useQuery(getInvitationsOpts);

    return {
        items: toActivity(pings.data ?? [], invitations.data ?? []),
        isLoading: pings.isLoading || invitations.isLoading,
        error: pings.error ?? invitations.error,
        refetch: () => void Promise.all([pings.refetch(), invitations.refetch()]),
    };
}

export function useUnreadCount(): number {
    return useActivity().items.filter((item) => item.isUnread).length;
}

export function useMarkActivityRead() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({ kind, id }: ActivityItem) =>
            apiRequest(
                kind === "ping"
                    ? `/api/v1/notifications/inbox/${id}/read`
                    : `/api/v1/sharing/invitations/${id}/read`,
                { method: "POST", fallback: "No se pudo marcar como leído." },
            ),
        onSettled: () => queryClient.invalidateQueries({ queryKey: activityQueryKey }),
    });
}
