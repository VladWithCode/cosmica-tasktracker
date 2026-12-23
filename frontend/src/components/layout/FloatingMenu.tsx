import { useState } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { ListPlus, Plus, ReceiptText, StickyNote, type LucideIcon } from "lucide-react";
import { primaryNav } from "@/components/layout/navigation";
import { QuickNoteDialog } from "@/components/notes/QuickNoteDialog";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useOpenNewTask } from "@/hooks/useOpenNewTask";
import { todayDateString } from "@/lib/date";
import { cn } from "@/lib/utils";
import { useOwnerAccess } from "@/queries/owner";

const CREATE_COUNT = 3;
const STAGGER_MS = 22;

const itemClass =
    "group ml-auto min-h-12 w-fit cursor-pointer justify-end gap-3 p-0 animate-in fade-in-0 slide-in-from-bottom-4 fill-mode-backwards duration-200 focus:bg-transparent";

/** Items nearest the button appear first. */
function itemDelay(distanceFromButton: number) {
    return { animationDelay: `${distanceFromButton * STAGGER_MS}ms` };
}

/**
 * The main menu. On phones it holds the main screens and the create actions.
 * From `md` up the sidebar has the screens, so only the create actions stay.
 */
export function FloatingMenu() {
    const [isOpen, setIsOpen] = useState(false);
    const [quickNoteOpen, setQuickNoteOpen] = useState(false);
    const navigate = useNavigate();
    const openNewTask = useOpenNewTask();
    const access = useOwnerAccess();
    const location = useRouterState({ select: (state) => state.location });

    /** After saving a note from a screen that does not list it, open the one that does. */
    const showNewNote = () => {
        const pathname = location.pathname.replace(/\/+$/, "");
        const { date } = location.search as { date?: string };
        const isListed =
            pathname === "/notes" ||
            (pathname === "/notes/history" && date === todayDateString());
        if (!isListed) {
            void navigate({ to: "/notes" });
        }
    };

    return (
        <>
            {isOpen ? (
                <div
                    aria-hidden
                    className="fixed inset-0 z-40 animate-in bg-black/40 backdrop-blur-[2px] fade-in-0 duration-200 md:hidden"
                />
            ) : null}

            <DropdownMenu onOpenChange={setIsOpen} open={isOpen}>
                <DropdownMenuTrigger
                    aria-label="Abrir menú"
                    className="hud-corners group fixed! bottom-[calc(1rem+env(safe-area-inset-bottom))] right-4 z-40 flex size-14 items-center justify-center rounded-sm border border-primary bg-primary text-primary-foreground shadow-glow-md outline-none transition-transform duration-150 active:scale-[0.98] focus-visible:ring-[3px] focus-visible:ring-ring/50 md:bottom-8 md:right-8 [--hud-corner:var(--primary-foreground)]"
                >
                    <Plus
                        aria-hidden
                        className="size-7 transition-transform duration-200 group-data-[state=open]:rotate-45"
                    />
                </DropdownMenuTrigger>
                <DropdownMenuContent
                    align="end"
                    alignOffset={-12}
                    className="space-y-2 border-0 bg-transparent p-3 shadow-none"
                    side="top"
                    sideOffset={0}
                >
                    <DropdownMenuGroup aria-label="Ir a" className="space-y-2 md:hidden">
                        {primaryNav.map(({ icon, label, to }, index) => (
                            <DropdownMenuItem
                                asChild
                                className={itemClass}
                                key={to}
                                style={itemDelay(CREATE_COUNT + primaryNav.length - 1 - index)}
                            >
                                <Link to={to}>
                                    <ItemContent icon={icon} label={label} />
                                </Link>
                            </DropdownMenuItem>
                        ))}
                    </DropdownMenuGroup>
                    <DropdownMenuSeparator className="ml-auto mr-0 w-32 bg-primary md:hidden" />
                    <DropdownMenuGroup aria-label="Crear" className="space-y-2">
                        <DropdownMenuItem
                            className={itemClass}
                            onSelect={openNewTask}
                            style={itemDelay(2)}
                        >
                            <ItemContent
                                icon={ListPlus}
                                isAction
                                label={
                                    access.name && access.canCreate
                                        ? `Habilidad para ${access.name}`
                                        : "Nueva misión"
                                }
                            />
                        </DropdownMenuItem>
                        <DropdownMenuItem
                            className={itemClass}
                            onSelect={() => setQuickNoteOpen(true)}
                            style={itemDelay(1)}
                        >
                            <ItemContent icon={StickyNote} isAction label="Nueva entrada" />
                        </DropdownMenuItem>
                        <DropdownMenuItem
                            asChild
                            className={itemClass}
                            style={itemDelay(0)}
                        >
                            <Link to="/market/new">
                                <ItemContent icon={ReceiptText} isAction label="Nueva compra" />
                            </Link>
                        </DropdownMenuItem>
                    </DropdownMenuGroup>
                </DropdownMenuContent>
            </DropdownMenu>

            <QuickNoteDialog
                onCreated={showNewNote}
                onOpenChange={setQuickNoteOpen}
                open={quickNoteOpen}
            />
        </>
    );
}

interface ItemContentProps {
    icon: LucideIcon;
    isAction?: boolean;
    label: string;
}

function ItemContent({ icon: Icon, isAction = false, label }: ItemContentProps) {
    return (
        <>
            <span className="max-w-[calc(100vw-7rem)] truncate rounded-sm border border-primary/40 bg-card px-3 py-2 text-sm font-semibold text-foreground transition-colors duration-150 group-focus:border-primary group-focus:bg-secondary group-focus-visible:ring-[3px] group-focus-visible:ring-ring/50 group-data-[status=active]:border-primary group-data-[status=active]:text-primary-text">
                {label}
            </span>
            <span
                className={cn(
                    "flex size-12 shrink-0 items-center justify-center rounded-sm border shadow-glow-sm transition-colors duration-150",
                    isAction
                        ? "border-primary bg-primary"
                        : "border-primary/40 bg-card group-focus:bg-secondary group-data-[status=active]:border-2 group-data-[status=active]:border-primary group-data-[status=active]:bg-secondary",
                )}
            >
                <Icon
                    aria-hidden
                    className={cn("size-5", isAction ? "text-primary-foreground" : "text-primary-text")}
                />
            </span>
        </>
    );
}
