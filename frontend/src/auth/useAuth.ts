import { queryClient } from "@/queries/queryClient";
import { apiFetch } from "@/lib/apiFetch";
import type { ApiResponse } from "@/types/api";
import type { User } from "@/types/auth";

interface SessionData {
    user: User;
}

export async function checkAuth(): Promise<boolean> {
    return (await getSessionUser()) !== null;
}

/** The signed-in user, or null without a valid session. */
export async function getSessionUser(): Promise<User | null> {
    try {
        const { data, ok } = await queryClient.fetchQuery({
            queryKey: ["session"],
            queryFn: async () => {
                const res = await apiFetch("/api/v1/auth/me", {
                    method: "GET",
                    credentials: "include",
                });
                const data = (await res.json()) as ApiResponse<SessionData>;
                return {
                    data,
                    ok: res.ok,
                };
            },
        });

        return ok && data.error === null ? (data.data?.user ?? null) : null;
    } catch {
        return null;
    }
}
