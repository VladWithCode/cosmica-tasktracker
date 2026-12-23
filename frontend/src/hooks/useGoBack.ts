import { useRouter } from "@tanstack/react-router";

/** Returns to the previous screen, or opens the fallback when the app started on this one. */
export function useGoBack(fallback: "/tasks" | "/notes" | "/market") {
    const router = useRouter();

    return () => {
        if (window.history.length > 1) {
            router.history.back();
        } else {
            void router.navigate({ to: fallback });
        }
    };
}
