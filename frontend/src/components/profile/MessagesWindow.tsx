import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { BellRing, ChevronRight, Users } from "lucide-react";
import { SystemError } from "@/components/system/SystemError";
import { SystemWindow } from "@/components/system/SystemWindow";
import { Button } from "@/components/ui/button";
import { timeAgo, type ActivityItem } from "@/lib/activity";
import { cn } from "@/lib/utils";
import { useActivity, useMarkActivityRead } from "@/queries/activity";

const PREVIEW_COUNT = 4;

/** Reminders and invitations. Opening one marks it as read. */
export function MessagesWindow() {
    const { items, isLoading, error, refetch } = useActivity();
    const [showAll, setShowAll] = useState(false);
    const unread = items.filter((item) => item.isUnread).length;
    const visible = showAll ? items : items.slice(0, PREVIEW_COUNT);

    if (error) {
        return <SystemError message={error.message} onRetry={refetch} />;
    }

    return (
        <SystemWindow
            badge={unread > 0}
            glow={unread > 0 ? "sm" : "none"}
            subtitle={
                unread > 0
                    ? `Recordatorios e invitaciones · ${unread} sin leer`
                    : "Recordatorios e invitaciones"
            }
            title="Mensajes del sistema"
        >
            {isLoading ? (
                <div
                    aria-label="Cargando datos del Sistema"
                    className="h-16 animate-pulse rounded-sm bg-muted"
                    role="status"
                />
            ) : null}
            {!isLoading && items.length === 0 ? (
                <p className="py-2 text-center text-sm text-muted-foreground">
                    Sin mensajes. Aquí verás los recordatorios que te envíen y quién comparte sus
                    misiones contigo.
                </p>
            ) : null}
            {visible.length > 0 ? (
                <ul className="space-y-2">
                    {visible.map((item) => (
                        <li key={item.id}>
                            <Message item={item} />
                        </li>
                    ))}
                </ul>
            ) : null}
            {items.length > PREVIEW_COUNT ? (
                <Button
                    aria-expanded={showAll}
                    className="mt-3 w-full"
                    onClick={() => setShowAll((current) => !current)}
                    size="touch"
                    type="button"
                    variant="outline"
                >
                    {showAll ? "Ver menos" : `Ver todos [${items.length}]`}
                </Button>
            ) : null}
        </SystemWindow>
    );
}

function Message({ item }: { item: ActivityItem }) {
    const { mutate: markRead } = useMarkActivityRead();
    const Icon = item.kind === "ping" ? BellRing : Users;
    const linkProps = {
        className: cn(
            "flex min-h-11 items-start gap-3 rounded-sm border px-3 py-2.5 transition-colors duration-150 hover:bg-secondary",
            item.isUnread ? "border-primary bg-secondary/60" : "border-primary/25",
        ),
        onClick: () => {
            if (item.isUnread) {
                markRead(item);
            }
        },
    };
    const content = (
        <>
            <Icon aria-hidden className="mt-0.5 size-5 shrink-0 text-primary-text" />
            <span className="min-w-0 flex-1 break-words text-sm">
                {item.isUnread ? (
                    <span className="block text-xs font-bold uppercase tracking-[0.14em] text-primary-text">
                        Nuevo
                    </span>
                ) : null}
                <span className={cn("text-foreground", item.isUnread && "font-semibold")}>
                    {item.title}
                </span>
                {item.body ? <span className="block text-foreground">{item.body}</span> : null}
                <span className="block text-xs text-muted-foreground">{timeAgo(item.createdAt)}</span>
            </span>
            <ChevronRight aria-hidden className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
        </>
    );

    return item.kind === "ping" ? (
        <Link {...linkProps} params={{ id: item.taskId }} to="/tasks/$id">
            {content}
        </Link>
    ) : (
        <Link {...linkProps} params={{ userId: item.ownerId }} to="/shared/$userId">
            {content}
        </Link>
    );
}
