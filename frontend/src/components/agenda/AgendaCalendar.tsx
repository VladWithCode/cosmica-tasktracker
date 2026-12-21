import { useNavigate } from "@tanstack/react-router";
import { DayCalendar, useCalendarMonth } from "@/components/calendar/DayCalendar";
import { useTaskMarkers } from "@/hooks/useDayMarkers";
import { useOwnerAccess } from "@/queries/owner";

export function AgendaCalendar() {
    const navigate = useNavigate();
    const access = useOwnerAccess();
    const { month, setMonth, range } = useCalendarMonth();
    const markers = useTaskMarkers(range, access.ownerId);

    return (
        <DayCalendar
            markers={markers}
            month={month}
            onMonthChange={setMonth}
            onSelectDate={(date) => void navigate({ to: "/agenda", search: { date } })}
            subtitle={access.name ? `Misiones de ${access.name} por día` : "Tus misiones por día"}
            title="Itinerario"
        />
    );
}
