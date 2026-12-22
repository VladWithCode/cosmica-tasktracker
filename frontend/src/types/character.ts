export interface CharacterAccount {
    id: string;
    username: string;
    fullname: string;
    /** Null when the account has the default character. */
    model: { filename: string; size_bytes: number; updated_at: string } | null;
}
