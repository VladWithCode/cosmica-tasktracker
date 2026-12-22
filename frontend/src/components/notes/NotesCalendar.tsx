import { useNavigate } from "@tanstack/react-router";
import { DayCalendar, useCalendarMonth } from "@/components/calendar/DayCalendar";
import { useNoteMarkers } from "@/hooks/useDayMarkers";

export function NotesCalendar() {
    const navigate = useNavigate();
    const { month, setMonth, range } = useCalendarMonth();
    const markers = useNoteMarkers(range);

    return (
        <DayCalendar
            markers={markers}
            month={month}
            onMonthChange={setMonth}
            onSelectDate={(date) => void navigate({ to: "/notes/history", search: { date } })}
            subtitle="Tus notas por día"
            title="Archivo de bitácora"
        />
    );
}
