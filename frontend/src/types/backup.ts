export interface BackupCount {
    new: number;
    existing: number;
}

export interface BackupResult {
    schedules: BackupCount;
    tasks: BackupCount;
    completions: BackupCount;
    notes: BackupCount;
    stores: BackupCount;
    products: BackupCount;
    tickets: BackupCount;
    shopping_list: BackupCount;
}

export interface BackupReport {
    exported_at: string;
    result: BackupResult;
}

/** A file the user chose, or a backup in their Google Drive. */
export type BackupSource = File | { driveId: string };

export interface DriveStatus {
    configured: boolean;
    connected: boolean;
    email: string;
    needs_reconnect: boolean;
    last_backup_at: string | null;
    auto_backup: boolean;
    /** Null while no automatic backup is planned. */
    next_backup_at: string | null;
    /** Set while automatic backups keep failing. */
    problem: "drive_full" | "unavailable" | null;
}

export interface DriveBackup {
    id: string;
    name: string;
    created_at: string;
    size_bytes: number;
    from_this_account: boolean;
}
