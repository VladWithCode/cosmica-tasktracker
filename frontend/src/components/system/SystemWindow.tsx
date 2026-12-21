import { useId, type ReactNode } from "react";
import { cn } from "@/lib/utils";

type SystemWindowVariant = "default" | "alert" | "success";
type SystemWindowGlow = "none" | "sm" | "md";

interface SystemWindowProps {
    title: string;
    subtitle?: string;
    variant?: SystemWindowVariant;
    badge?: boolean;
    glow?: SystemWindowGlow;
    actions?: ReactNode;
    children: ReactNode;
    className?: string;
    bodyClassName?: string;
}

const frameByVariant: Record<SystemWindowVariant, string> = {
    default: "border-primary/50",
    alert: "border-destructive/60 [--glow:var(--destructive)] [--hud-corner:var(--destructive)]",
    success: "border-success/60 [--glow:var(--success)] [--hud-corner:var(--success)]",
};

const titleByVariant: Record<SystemWindowVariant, string> = {
    default: "text-primary-text",
    alert: "text-destructive",
    success: "text-success",
};

const glowClass: Record<SystemWindowGlow, string> = {
    none: "",
    sm: "shadow-glow-sm",
    md: "shadow-glow-md",
};

export function SystemWindow({
    title,
    subtitle,
    variant = "default",
    badge = false,
    glow = "sm",
    actions,
    children,
    className,
    bodyClassName,
}: SystemWindowProps) {
    const titleId = useId();

    return (
        <section
            aria-labelledby={titleId}
            className={cn(
                "hud-corners rounded-sm border bg-card/92 text-card-foreground",
                frameByVariant[variant],
                glowClass[glow],
                className,
            )}
        >
            <header className="flex items-center gap-3 border-b border-inherit bg-secondary/60 px-4 py-2.5">
                {badge ? (
                    <span
                        aria-hidden
                        className={cn(
                            "flex size-6 shrink-0 items-center justify-center rounded-sm border border-current font-display text-xs font-bold",
                            titleByVariant[variant],
                        )}
                    >
                        !
                    </span>
                ) : null}
                <div className="min-w-0 flex-1">
                    <h2
                        id={titleId}
                        className={cn(
                            "text-glow font-display text-sm font-bold uppercase tracking-[0.18em]",
                            titleByVariant[variant],
                        )}
                    >
                        <span aria-hidden>{"[\u00a0"}</span>
                        {title}
                        <span aria-hidden>{"\u00a0]"}</span>
                    </h2>
                    {subtitle ? (
                        <p className="mt-0.5 text-sm text-muted-foreground">{subtitle}</p>
                    ) : null}
                </div>
                {actions}
            </header>
            <div className={cn("p-4", bodyClassName)}>{children}</div>
        </section>
    );
}
