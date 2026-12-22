import { apiFetch } from "@/lib/apiFetch";
import { getApiError, type ApiResponse } from "@/types/api";

export class ApiError extends Error {
    readonly status: number;
    readonly code: string | null;
    readonly fields: Record<string, string>;

    constructor(
        message: string,
        details: { status: number; code?: string | null; fields?: Record<string, string> },
    ) {
        super(message);
        this.name = "ApiError";
        this.status = details.status;
        this.code = details.code ?? null;
        this.fields = details.fields ?? {};
    }
}

interface ApiRequestOptions {
    method?: "GET" | "POST" | "PUT" | "DELETE";
    body?: unknown;
    query?: Record<string, string | null | undefined>;
    /** Shown when the server answers with an error and no message. */
    fallback: string;
}

export async function apiRequest<TData>(
    path: string,
    { method = "GET", body, query, fallback }: ApiRequestOptions,
): Promise<Partial<TData>> {
    const response = await apiFetch(buildUrl(path, query), {
        method,
        // A removal may be sent while the page closes.
        keepalive: method === "DELETE",
        ...encodeBody(body),
    });
    const payload = (await response.json().catch(() => null)) as ApiResponse<TData> | null;

    if (!response.ok) {
        throw new ApiError(payload ? getApiError(payload, fallback) : fallback, {
            status: response.status,
            code: payload?.error,
            fields: readFields(payload?.data),
        });
    }

    return payload?.data ?? {};
}

function encodeBody(body: unknown): RequestInit {
    if (body === undefined) {
        return {};
    }
    // The browser writes the multipart header itself, with the boundary it chose.
    return body instanceof FormData
        ? { body }
        : { body: JSON.stringify(body), headers: { "Content-Type": "application/json" } };
}

function buildUrl(path: string, query: ApiRequestOptions["query"]) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query ?? {})) {
        if (value) {
            params.set(key, value);
        }
    }
    const search = params.toString();
    return search ? `${path}?${search}` : path;
}

function readFields(data: unknown): Record<string, string> {
    if (!data || typeof data !== "object" || !("fields" in data) || !data.fields) {
        return {};
    }
    return data.fields as Record<string, string>;
}
