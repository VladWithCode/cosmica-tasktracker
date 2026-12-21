import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { NotebookPen, Plus, Swords, type LucideIcon } from "lucide-react";
import { QuickNoteDialog } from "@/components/notes/QuickNoteDialog";
import { todayDateString } from "@/lib/date";
import { cn } from "@/lib/utils";

type MenuItem = {
    icon: LucideIcon;
    label: string;
    action: "new-note" | "new-task";
};

const menuItems: MenuItem[] = [
    { icon: NotebookPen, label: "Nueva entrada", action: "new-note" },
    { icon: Swords, label: "Nueva misión", action: "new-task" },
];

export function FloatingActionButton() {
    const [isOpen, setIsOpen] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);
    const navigate = useNavigate();

    const [quickNoteOpen, setQuickNoteOpen] = useState(false);
    const location = useRouterState({ select: (state) => state.location });

    const toggle = useCallback(() => setIsOpen((prev) => !prev), []);
    const close = useCallback(() => setIsOpen(false), []);

    /**
     * Whether a note created right now would show up on screen. The menu is
     * reachable from anywhere, so after saving from a view that would not list
     * the new note we send the user somewhere it is visible.
     */
    const showsTodaysNotes = useCallback(() => {
        const pathname = location.pathname.replace(/\/+$/, "") || "/";
        if (pathname === "/notes") return true;
        if (pathname === "/notes/history") {
            const { date } = location.search as { date?: string };
            return date === todayDateString();
        }
        return false;
    }, [location]);

    /** A new task starts on the day open in the agenda. */
    const viewedDay = useCallback(() => {
        const { date } = location.search as { date?: string };
        return location.pathname.startsWith("/agenda") && date ? { date } : {};
    }, [location]);

    const handleNoteCreated = useCallback(() => {
        if (!showsTodaysNotes()) {
            void navigate({ to: "/notes" });
        }
    }, [navigate, showsTodaysNotes]);

    // Close on click outside
    useEffect(() => {
        if (!isOpen) return;
        const handler = (e: MouseEvent) => {
            if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
                close();
            }
        };
        document.addEventListener("mousedown", handler);
        return () => document.removeEventListener("mousedown", handler);
    }, [isOpen, close]);

    // Close on Escape
    useEffect(() => {
        if (!isOpen) return;
        const handler = (e: KeyboardEvent) => {
            if (e.key === "Escape") close();
        };
        window.addEventListener("keydown", handler);
        return () => window.removeEventListener("keydown", handler);
    }, [isOpen, close]);

    const handleItemClick = useCallback(
        (item: MenuItem) => {
            close();
            if (item.action === "new-note") {
                setQuickNoteOpen(true);
                return;
            }
            void navigate({ to: "/tasks/new", search: viewedDay() });
        },
        [close, navigate, viewedDay],
    );

    return (
        <>
            {/* Backdrop */}
            {isOpen ? (
                <div
                    aria-hidden
                    className="fixed inset-0 z-40 bg-black/20 backdrop-blur-[2px] md:hidden"
                    onClick={close}
                />
            ) : null}

            <div
                ref={containerRef}
                className="fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] right-4 z-40 md:bottom-8 md:right-8"
            >
                {/* Menu items */}
                <nav
                    aria-label="Crear"
                    inert={!isOpen}
                    className={cn(
                        "absolute bottom-16 right-0 flex flex-col-reverse gap-2 transition-all duration-200",
                        isOpen
                            ? "pointer-events-auto translate-y-0 opacity-100"
                            : "pointer-events-none translate-y-4 opacity-0",
                    )}
                >
                    {menuItems.map((item, i) => (
                        <button
                            key={item.label}
                            className="flex min-h-11 items-center gap-3 whitespace-nowrap rounded-sm border border-primary/40 bg-card px-4 py-2.5 shadow-glow-sm transition-colors duration-150 hover:bg-secondary"
                            onClick={() => handleItemClick(item)}
                            style={{
                                transitionDelay: isOpen ? `${i * 40}ms` : "0ms",
                            }}
                            type="button"
                        >
                            <item.icon aria-hidden className="size-5 text-primary-text" />
                            <span className="text-sm font-semibold text-foreground">
                                {item.label}
                            </span>
                        </button>
                    ))}
                </nav>

                {/* FAB toggle */}
                <button
                    aria-expanded={isOpen}
                    aria-label={isOpen ? "Cerrar menú de creación" : "Crear"}
                    className="hud-corners flex size-14 items-center justify-center rounded-sm border border-primary bg-primary text-primary-foreground shadow-glow-md transition-transform duration-150 active:scale-[0.98] [--hud-corner:var(--primary-foreground)]"
                    onClick={toggle}
                    type="button"
                >
                    <Plus
                        aria-hidden
                        className={cn(
                            "size-7 transition-transform duration-200",
                            isOpen && "rotate-45",
                        )}
                    />
                </button>
            </div>

            <QuickNoteDialog
                open={quickNoteOpen}
                onOpenChange={setQuickNoteOpen}
                date={todayDateString()}
                onCreated={handleNoteCreated}
            />
        </>
    );
}
