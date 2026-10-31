import { Outlet, createRootRoute } from "@tanstack/react-router";
import { Toaster } from "@/components/ui/sonner";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "@/queries/queryClient";

export const Route = createRootRoute({
    component: () => {
        return (
            <QueryClientProvider client={queryClient}>
                <Outlet />
                <Toaster />
            </QueryClientProvider>
        )
    },
});
