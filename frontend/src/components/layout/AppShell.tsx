import type { ReactNode } from "react";
import { BottomNav } from "@/components/layout/BottomNav";
import { FloatingActionButton } from "@/components/layout/FloatingActionButton";
import { SideNav } from "@/components/layout/SideNav";
import { TopAppBar } from "@/components/layout/TopAppBar";
import { useShortcuts } from "@/hooks/useShortcuts";
import { cn } from "@/lib/utils";

interface AppShellProps {
    children: ReactNode;
    className?: string;
    contentClassName?: string;
    /** Set on screens that show the selected ally's data. */
    ownerSwitcher?: boolean;
    showBackButton?: boolean;
    title?: string;
}

export function AppShell({
    children,
    className,
    contentClassName,
    ownerSwitcher = false,
    showBackButton = false,
    title,
}: AppShellProps) {
    useShortcuts();

    return (
        <div
            className={cn(
                "bg-hud-grid flex h-full w-full font-sans text-foreground selection:bg-primary selection:text-primary-foreground",
                className,
            )}
        >
            <SideNav className="hidden md:flex" />
            <div className="grid min-w-0 flex-1 grid-rows-[auto_1fr]">
                <TopAppBar
                    ownerSwitcher={ownerSwitcher}
                    showBackButton={showBackButton}
                    title={title}
                />
                <div
                    className={cn(
                        "relative min-h-0 overflow-y-auto pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0",
                        contentClassName,
                    )}
                >
                    {children}
                </div>
            </div>
            <BottomNav className="md:hidden" />
            <FloatingActionButton />
        </div>
    );
}
