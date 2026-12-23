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
