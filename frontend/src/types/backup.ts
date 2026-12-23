export interface BackupCount {
    new: number;
    existing: number;
}

export interface BackupResult {
    schedules: BackupCount;
    tasks: BackupCount;
    completions: BackupCount;
    notes: BackupCount;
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
}

export interface DriveBackup {
    id: string;
    name: string;
    created_at: string;
    size_bytes: number;
    from_this_account: boolean;
}
