import { useEffect } from "react";
import { useNavigate } from "@tanstack/react-router";
import { primaryNav } from "@/components/layout/navigation";
import { useOpenNewTask } from "@/hooks/useOpenNewTask";

/** Ctrl/Cmd+K creates a task and Ctrl/Cmd+1 to 7 open the main screens. */
export function useShortcuts() {
    const navigate = useNavigate();
    const openNewTask = useOpenNewTask();

    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            const hasModifier = (event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey;
            if (!hasModifier || isEditing(event.target)) {
                return;
            }
            if (event.key.toLowerCase() === "k") {
                event.preventDefault();
                openNewTask();
                return;
            }
            const screen = primaryNav[Number(event.key) - 1];
            if (screen) {
                event.preventDefault();
                void navigate({ to: screen.to });
            }
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [navigate, openNewTask]);
}

/** A shortcut must not close a form or a dialog in use. */
function isEditing(target: EventTarget | null) {
    return (
        target instanceof HTMLElement &&
        (target.isContentEditable || target.closest("input, textarea, select, [role=dialog]") !== null)
    );
}
