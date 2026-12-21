import { useRouter } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { OwnerSwitcher } from "@/components/layout/OwnerSwitcher";
import { ProfileLink } from "@/components/layout/ProfileLink";
import { ThemeToggle } from "@/components/layout/ThemeToggle";

interface TopAppBarProps {
    ownerSwitcher?: boolean;
    showBackButton?: boolean;
    title?: string;
}

export function TopAppBar({
    ownerSwitcher = false,
    showBackButton = false,
    title = "Cosmica Tasktracker",
}: TopAppBarProps) {
    const router = useRouter();

    const handleBack = () => {
        // If there's browser history, go back; otherwise navigate to /tasks as fallback
        if (window.history.length > 1) {
            router.history.back();
        } else {
            void router.navigate({ to: "/tasks" });
        }
    };

    return (
        <header className="sticky top-0 z-40 flex h-16 w-full items-center gap-3 border-b border-primary/30 bg-card/92 px-4 backdrop-blur-md sm:px-6">
            {showBackButton ? (
                <button
                    aria-label="Volver"
                    className="flex size-11 shrink-0 items-center justify-center rounded-sm border border-primary/40 text-primary-text transition-colors duration-150 hover:bg-secondary active:scale-[0.98]"
                    onClick={handleBack}
                    type="button"
                >
                    <ArrowLeft aria-hidden className="size-5" />
                </button>
            ) : null}
            <h1 className="min-w-0 flex-1 truncate font-display text-lg font-bold tracking-wide text-foreground">
                {title}
            </h1>
            {ownerSwitcher ? <OwnerSwitcher /> : null}
            <div className="flex shrink-0 items-center gap-2 md:hidden">
                <ThemeToggle />
                <ProfileLink />
            </div>
        </header>
    );
}
