import { queryClient } from "@/queries/queryClient";
import { apiFetch } from "@/lib/apiFetch";
import type { ApiResponse } from "@/types/api";
import type { User } from "@/types/auth";

interface SessionData {
    user: User;
}

// Simple fetch to check if the user is authenticated
export async function checkAuth(): Promise<boolean> {
    try {
        const data = await queryClient.fetchQuery({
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

        return data.ok && data.data.error === null;
    } catch {
        return false;
    }
}
