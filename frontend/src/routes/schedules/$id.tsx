import { createFileRoute } from "@tanstack/react-router";
import { RoutineDetailPage } from "@/pages/RoutineDetailPage";

export const Route = createFileRoute("/schedules/$id")({
    component: RouteComponent,
});

function RouteComponent() {
    const { id } = Route.useParams();

    return <RoutineDetailPage scheduleId={id} />;
}
