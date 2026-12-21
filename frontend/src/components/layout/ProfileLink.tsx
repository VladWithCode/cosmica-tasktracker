import { Link } from "@tanstack/react-router";
import { User } from "lucide-react";
import { cn } from "@/lib/utils";
import { useUnreadCount } from "@/queries/activity";

export function ProfileLink({ showLabel = false, className }: { showLabel?: boolean; className?: string }) {
    const unread = useUnreadCount();
    const unreadLabel = unread === 1 ? "1 mensaje sin leer" : `${unread} mensajes sin leer`;

    return (
        <Link
            aria-label={`${showLabel ? "Jugador" : "Perfil de jugador"}${unread > 0 ? `, ${unreadLabel}` : ""}`}
            className={cn(
                "relative flex h-11 min-w-11 items-center justify-center gap-3 rounded-sm border border-primary/40 text-primary-text transition-colors duration-150 hover:bg-secondary data-[status=active]:bg-secondary data-[status=active]:shadow-glow-sm",
                showLabel && "justify-start border-transparent px-3 text-sm font-semibold",
                className,
            )}
            to="/profile"
        >
            <User aria-hidden className="size-5" />
            {showLabel ? <span>Jugador</span> : null}
            {unread > 0 ? (
                <span
                    aria-hidden
                    className={cn(
                        "flex h-5 min-w-5 items-center justify-center rounded-sm bg-primary px-1 text-xs font-bold tabular-nums text-primary-foreground",
                        showLabel ? "ml-auto" : "absolute -right-1.5 -top-1.5",
                    )}
                >
                    {unread > 99 ? "99+" : unread}
                </span>
            ) : null}
        </Link>
    );
}
