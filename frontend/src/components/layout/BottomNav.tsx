import { Link } from "@tanstack/react-router";
import { primaryNav } from "@/components/layout/navigation";
import { cn } from "@/lib/utils";

export function BottomNav({ className }: { className?: string }) {
    return (
        <nav
            aria-label="Navegación principal"
            className={cn(
                "fixed inset-x-0 bottom-0 z-40 border-t border-primary/30 bg-card/92 pb-[env(safe-area-inset-bottom)] backdrop-blur-md",
                className,
            )}
        >
            <ul className="grid h-16 grid-cols-5">
                {primaryNav.map(({ label, to, icon: Icon }) => (
                    <li key={to}>
                        <Link
                            className="relative flex h-full flex-col items-center justify-center gap-1 px-1 text-xs font-semibold text-muted-foreground transition-colors duration-150 hover:text-primary-text data-[status=active]:text-primary-text data-[status=active]:before:absolute data-[status=active]:before:inset-x-4 data-[status=active]:before:top-0 data-[status=active]:before:h-0.5 data-[status=active]:before:bg-primary data-[status=active]:before:shadow-glow-sm"
                            to={to}
                        >
                            <Icon aria-hidden className="size-5" />
                            <span className="max-w-full truncate">{label}</span>
                        </Link>
                    </li>
                ))}
            </ul>
        </nav>
    );
}
