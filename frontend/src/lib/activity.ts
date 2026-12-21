import type { NotificationInboxItem, SharingInvitation } from "@/types/sharing";

interface ActivityBase {
    id: string;
    createdAt: string;
    isUnread: boolean;
    title: string;
    body: string;
}

export type ActivityItem =
    | (ActivityBase & { kind: "ping"; taskId: string })
    | (ActivityBase & { kind: "invitation"; ownerId: string });

/** Reminders and invitations in one list, newest first. */
export function toActivity(
    pings: NotificationInboxItem[],
    invitations: SharingInvitation[],
): ActivityItem[] {
    const items: ActivityItem[] = [
        ...pings.map((ping) => ({
            kind: "ping" as const,
            id: ping.id,
            createdAt: ping.created_at,
            isUnread: !ping.read_at,
            title: `${ping.sender_fullname || ping.sender_username} te recordó «${ping.task_title}»`,
            body: ping.message ?? "",
            taskId: ping.task_id,
        })),
        ...invitations.map((invitation) => ({
            kind: "invitation" as const,
            id: invitation.id,
            createdAt: invitation.created_at,
            isUnread: !invitation.read_at,
            title: `${invitation.owner_fullname || invitation.owner_username} compartió sus misiones contigo`,
            body: "",
            ownerId: invitation.owner_user_id,
        })),
    ];
    return items.sort((first, second) => Date.parse(second.createdAt) - Date.parse(first.createdAt));
}

const relativeFormat = new Intl.RelativeTimeFormat("es", { numeric: "auto" });

/** "hace 5 minutos", "ayer". */
export function timeAgo(moment: string, now = Date.now()): string {
    const minutes = Math.round((Date.parse(moment) - now) / 60_000);
    if (minutes > -60) return relativeFormat.format(Math.min(minutes, 0), "minute");
    const hours = Math.round(minutes / 60);
    if (hours > -24) return relativeFormat.format(hours, "hour");
    return relativeFormat.format(Math.round(hours / 24), "day");
}
