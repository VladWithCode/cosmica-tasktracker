import { Link } from "@tanstack/react-router";
import {
    BellRing,
    Check,
    CircleX,
    EllipsisVertical,
    EyeOff,
    NotebookPen,
    Play,
    RotateCcw,
    SkipForward,
    SquarePen,
} from "lucide-react";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { isSettled } from "@/lib/tasks";
import type { TaskFeedItem, TaskStatus } from "@/types/task";

const itemClass = "min-h-11 gap-3 rounded-sm px-3 text-sm font-medium";

interface TaskActionsMenuProps {
    task: TaskFeedItem;
    canEdit: boolean;
    onDismiss: () => void;
    onPing?: () => void;
    onStatus: (status: TaskStatus) => void;
}

export function TaskActionsMenu({
    task,
    canEdit,
    onDismiss,
    onPing,
    onStatus,
}: TaskActionsMenuProps) {
    const status = task.status_level;

    if (!canEdit && !onPing) {
        return null;
    }

    return (
        <DropdownMenu>
            <DropdownMenuTrigger
                aria-label={`Más acciones de ${task.title}`}
                className="flex h-11 w-9 shrink-0 items-center justify-center rounded-sm text-muted-foreground transition-colors duration-150 hover:bg-secondary hover:text-primary-text data-[state=open]:bg-secondary data-[state=open]:text-primary-text"
            >
                <EllipsisVertical aria-hidden className="size-5" />
            </DropdownMenuTrigger>
            <DropdownMenuContent
                align="end"
                className="min-w-56 rounded-sm border-primary/50 shadow-glow-sm"
            >
                {onPing ? (
                    <DropdownMenuItem className={itemClass} onSelect={onPing}>
                        <BellRing aria-hidden /> Enviar recordatorio
                    </DropdownMenuItem>
                ) : null}
                {onPing && canEdit ? <DropdownMenuSeparator /> : null}
                {canEdit ? (
                    <>
                        {status !== "in_progress" ? (
                            <DropdownMenuItem
                                className={itemClass}
                                onSelect={() => onStatus("in_progress")}
                            >
                                <Play aria-hidden /> Iniciar
                            </DropdownMenuItem>
                        ) : null}
                        {status !== "completed" ? (
                            <DropdownMenuItem
                                className={itemClass}
                                onSelect={() => onStatus("completed")}
                            >
                                <Check aria-hidden /> Completar
                            </DropdownMenuItem>
                        ) : null}
                        {isSettled(status) || status === "in_progress" ? (
                            <DropdownMenuItem
                                className={itemClass}
                                onSelect={() => onStatus("pending")}
                            >
                                <RotateCcw aria-hidden /> Marcar pendiente
                            </DropdownMenuItem>
                        ) : null}
                        {status !== "skipped" ? (
                            <DropdownMenuItem
                                className={itemClass}
                                onSelect={() => onStatus("skipped")}
                            >
                                <SkipForward aria-hidden /> Omitir
                            </DropdownMenuItem>
                        ) : null}
                        {status !== "failed" ? (
                            <DropdownMenuItem
                                className={itemClass}
                                onSelect={() => onStatus("failed")}
                            >
                                <CircleX aria-hidden /> Marcar fallida
                            </DropdownMenuItem>
                        ) : null}
                        {status !== "dismissed" ? (
                            <DropdownMenuItem className={itemClass} onSelect={onDismiss}>
                                <EyeOff aria-hidden /> Descartar por hoy
                            </DropdownMenuItem>
                        ) : null}
                        <DropdownMenuSeparator />
                        <DropdownMenuItem asChild className={itemClass}>
                            <Link hash="notas" params={{ id: task.id }} to="/tasks/$id">
                                <NotebookPen aria-hidden /> Añadir nota
                            </Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem asChild className={itemClass}>
                            <Link params={{ id: task.id }} to="/tasks/$id">
                                <SquarePen aria-hidden /> Ver y editar
                            </Link>
                        </DropdownMenuItem>
                    </>
                ) : null}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
