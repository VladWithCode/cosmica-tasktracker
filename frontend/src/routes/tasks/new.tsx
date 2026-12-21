import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { isValidDateString } from "@/lib/date";
import { TaskNewPage } from "@/pages/TaskNewPage";

export const Route = createFileRoute("/tasks/new")({
    component: RouteComponent,
    validateSearch: (search: Record<string, unknown>): { date?: string } =>
        isValidDateString(search.date) ? { date: search.date } : {},
});

function RouteComponent() {
    const { date } = Route.useSearch();

    return (
        <AppShell showBackButton title="Nueva misión">
            <TaskNewPage date={date} />
        </AppShell>
    );
}
