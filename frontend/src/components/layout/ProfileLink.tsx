import { Link } from "@tanstack/react-router";
import { User } from "lucide-react";
import { cn } from "@/lib/utils";

export function ProfileLink({ showLabel = false, className }: { showLabel?: boolean; className?: string }) {
    return (
        <Link
            aria-label={showLabel ? undefined : "Perfil de jugador"}
            className={cn(
                "flex h-11 min-w-11 items-center justify-center gap-3 rounded-sm border border-primary/40 text-primary-text transition-colors duration-150 hover:bg-secondary data-[status=active]:bg-secondary data-[status=active]:shadow-glow-sm",
                showLabel && "justify-start border-transparent px-3 text-sm font-semibold",
                className,
            )}
            to="/profile"
        >
            <User aria-hidden className="size-5" />
            {showLabel ? <span>Jugador</span> : null}
        </Link>
    );
}
