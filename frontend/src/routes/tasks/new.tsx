import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { isValidDateString } from "@/lib/date";
import { TaskNewPage } from "@/pages/TaskNewPage";

interface NewTaskSearch {
    date?: string;
    /** Opens the form as a routine, or as the ready-made water routine. */
    tipo?: "habilidad" | "agua";
}

export const Route = createFileRoute("/tasks/new")({
    component: RouteComponent,
    validateSearch: (search: Record<string, unknown>): NewTaskSearch => ({
        ...(isValidDateString(search.date) && { date: search.date }),
        ...((search.tipo === "habilidad" || search.tipo === "agua") && { tipo: search.tipo }),
    }),
});

function RouteComponent() {
    const { date, tipo } = Route.useSearch();

    return (
        <AppShell showBackButton title="Nueva misión">
            <TaskNewPage date={date} type={tipo} />
        </AppShell>
    );
}
