import { apiFetch } from "@/lib/apiFetch";

/** The server has the same limit. */
export const MAX_MODEL_BYTES = 5 * 1024 * 1024;

export function modelFileError(file: File): string | undefined {
    if (!file.name.toLowerCase().endsWith(".glb")) {
        return "Elige un archivo .glb";
    }
    if (file.size > MAX_MODEL_BYTES) {
        return `El modelo pesa ${formatFileSize(file.size)} y el máximo es ${formatFileSize(MAX_MODEL_BYTES)}.`;
    }
    return undefined;
}

export function formatFileSize(bytes: number): string {
    const kilobytes = bytes / 1024;
    return kilobytes < 1024
        ? `${Math.max(1, Math.round(kilobytes))} KB`
        : `${Number((kilobytes / 1024).toFixed(1))} MB`;
}

export async function fetchModel(url: string, signal: AbortSignal): Promise<ArrayBuffer> {
    return readModel(await fetch(url, { signal }));
}

/** The model that a superadmin assigned to the player, or null for the default character. */
export async function fetchAssignedModel(signal: AbortSignal): Promise<ArrayBuffer | null> {
    const response = await apiFetch("/api/v1/character/model", { signal });
    return response.status === 204 ? null : readModel(response);
}

function readModel(response: Response) {
    if (!response.ok) {
        throw new Error(`${response.url} answered ${response.status}`);
    }
    return response.arrayBuffer();
}
