import { Link } from "@tanstack/react-router";
import { primaryNav } from "@/components/layout/navigation";
import { ProfileLink } from "@/components/layout/ProfileLink";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { cn } from "@/lib/utils";

export function SideNav({ className }: { className?: string }) {
    return (
        <aside
            className={cn(
                "w-64 shrink-0 flex-col border-r border-primary/30 bg-card/92 backdrop-blur-md",
                className,
            )}
        >
            <div className="border-b border-primary/30 px-5 py-5">
                <p className="text-glow font-display text-lg font-bold uppercase tracking-[0.2em] text-primary-text">
                    Cosmica
                </p>
                <p className="mt-0.5 text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                    Tasktracker
                </p>
            </div>

            <nav aria-label="Navegación principal" className="flex-1 overflow-y-auto px-3 py-4">
                <ul className="space-y-1">
                    {primaryNav.map(({ label, to, icon: Icon }) => (
                        <li key={to}>
                            <Link
                                className="flex h-11 items-center gap-3 rounded-sm border-l-2 border-transparent px-3 text-sm font-semibold text-muted-foreground transition-colors duration-150 hover:bg-secondary hover:text-foreground data-[status=active]:border-primary data-[status=active]:bg-secondary data-[status=active]:text-primary-text data-[status=active]:shadow-glow-sm"
                                to={to}
                            >
                                <Icon aria-hidden className="size-5" />
                                {label}
                            </Link>
                        </li>
                    ))}
                </ul>
            </nav>

            <div className="space-y-1 border-t border-primary/30 px-3 py-3">
                <ProfileLink showLabel className="w-full" />
                <ThemeToggle showLabel className="w-full" />
            </div>
        </aside>
    );
}
