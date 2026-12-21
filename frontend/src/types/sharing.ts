export type SharingAccessLevel = "view" | "manage" | "ping_only";

export interface SharingGrant {
    id: string;
    owner_user_id: string;
    grantee_user_id: string;
    access_level: SharingAccessLevel;
    can_view: boolean;
    can_create: boolean;
    can_edit_tasks: boolean;
    can_ping: boolean;
    owner_username?: string;
    owner_fullname?: string;
    owner_email?: string;
    grantee_username?: string;
    grantee_fullname?: string;
    grantee_email?: string;
    created_at: string;
    updated_at: string;
    revoked_at?: string | null;
}

export interface SharingUser {
    id: string;
    username: string;
    fullname: string;
    email?: string;
}

export interface CreateSharingGrantInput {
    access_level: SharingAccessLevel;
    grantee_user_id: string;
}

export interface SharingInvitation {
    id: string;
    grant_id: string;
    owner_user_id: string;
    owner_username: string;
    owner_fullname: string;
    access_level: string;
    read_at?: string | null;
    created_at: string;
}

export interface NotificationInboxItem {
    id: string;
    task_id: string;
    task_title: string;
    sender_user_id: string;
    sender_username: string;
    sender_fullname: string;
    message?: string;
    notification_sent: boolean;
    created_at: string;
    read_at?: string | null;
}
