import { Moon, Sun, SunMoon, type LucideIcon } from "lucide-react";
import { useTheme, type ThemePreference } from "@/hooks/useTheme";
import { cn } from "@/lib/utils";

const themeIcons: Record<ThemePreference, LucideIcon> = {
    system: SunMoon,
    light: Sun,
    dark: Moon,
};

const themeLabels: Record<ThemePreference, string> = {
    system: "Tema: sistema",
    light: "Tema: claro",
    dark: "Tema: oscuro",
};

export function ThemeToggle({ showLabel = false, className }: { showLabel?: boolean; className?: string }) {
    const { preference, cycle } = useTheme();
    const Icon = themeIcons[preference];

    return (
        <button
            aria-label={showLabel ? undefined : themeLabels[preference]}
            className={cn(
                "flex h-11 min-w-11 items-center justify-center gap-3 rounded-sm text-primary-text transition-colors duration-150 hover:bg-secondary",
                showLabel && "justify-start px-3 text-sm font-semibold",
                className,
            )}
            onClick={cycle}
            title={themeLabels[preference]}
            type="button"
        >
            <Icon aria-hidden className="size-5" />
            {showLabel ? <span>{themeLabels[preference]}</span> : null}
        </button>
    );
}
