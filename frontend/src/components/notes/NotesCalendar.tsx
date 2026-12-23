import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Download } from "lucide-react";
import { DayCalendar, useCalendarMonth } from "@/components/calendar/DayCalendar";
import { ExportNotesDialog } from "@/components/notes/ExportNotesDialog";
import { Button } from "@/components/ui/button";
import { useNoteMarkers } from "@/hooks/useDayMarkers";

export function NotesCalendar() {
    const navigate = useNavigate();
    const { month, setMonth, range } = useCalendarMonth();
    const markers = useNoteMarkers(range);
    const [isExporting, setIsExporting] = useState(false);

    return (
        <DayCalendar
            markers={markers}
            month={month}
            onMonthChange={setMonth}
            onSelectDate={(date) => void navigate({ to: "/notes/history", search: { date } })}
            subtitle="Tus notas por día"
            title="Archivo de bitácora"
        >
            <div className="mt-2 flex justify-end border-t border-primary/20 p-2 pt-4">
                <Button onClick={() => setIsExporting(true)} size="touch" type="button" variant="outline">
                    <Download aria-hidden />
                    Exportar notas
                </Button>
            </div>
            <ExportNotesDialog onOpenChange={setIsExporting} open={isExporting} />
        </DayCalendar>
    );
}
