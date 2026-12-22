import { useCallback } from "react";
import { useNavigate, useRouter } from "@tanstack/react-router";

/** Opens the create screen. A new task starts on the day open in the agenda. */
export function useOpenNewTask() {
    const navigate = useNavigate();
    const router = useRouter();

    return useCallback(() => {
        const { pathname, search } = router.state.location;
        const { date } = search as { date?: string };
        void navigate({
            to: "/tasks/new",
            search: pathname.startsWith("/agenda") && date ? { date } : {},
        });
    }, [navigate, router]);
}
