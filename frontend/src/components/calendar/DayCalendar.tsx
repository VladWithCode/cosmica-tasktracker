import { useMemo, useState, type ReactNode } from "react";
import { firstOfMonth, MarkedCalendar, monthGridRange } from "@/components/calendar/MarkedCalendar";
import { SystemWindow } from "@/components/system/SystemWindow";
import { Button } from "@/components/ui/button";
import type { DayMarkers } from "@/hooks/useDayMarkers";
import { parseDateString, todayDateString } from "@/lib/date";

export function useCalendarMonth() {
    const [month, setMonth] = useState(() => firstOfMonth(todayDateString()));
    const range = useMemo(() => monthGridRange(month), [month]);
    return { month, setMonth, range };
}

interface DayCalendarProps {
    title: string;
    subtitle: string;
    month: Date;
    onMonthChange: (month: Date) => void;
    onSelectDate: (date: string) => void;
    markers: DayMarkers;
    /** Shown under the calendar. */
    children?: ReactNode;
}

export function DayCalendar({
    title,
    subtitle,
    month,
    onMonthChange,
    onSelectDate,
    markers,
    children,
}: DayCalendarProps) {
    const today = todayDateString();
    const year = parseDateString(today).getFullYear();

    return (
        <main className="mx-auto min-h-full max-w-3xl px-4 pb-28 pt-6 sm:px-6">
            <SystemWindow
                actions={
                    <Button onClick={() => onSelectDate(today)} size="touch" type="button" variant="outline">
                        Hoy
                    </Button>
                }
                bodyClassName="p-2 sm:p-4"
                glow="md"
                subtitle={subtitle}
                title={title}
            >
                <MarkedCalendar
                    captionLayout="dropdown"
                    className="p-1 [--cell-size:--spacing(11)]"
                    classNames={{ today: "rounded-sm bg-accent ring-1 ring-inset ring-primary" }}
                    endMonth={new Date(year + 5, 11, 1)}
                    formatters={{
                        formatMonthDropdown: (date) => date.toLocaleString("es-MX", { month: "long" }),
                    }}
                    markers={markers}
                    month={month}
                    onMonthChange={onMonthChange}
                    onSelectDate={onSelectDate}
                    startMonth={new Date(year - 5, 0, 1)}
                />
                {markers.isError ? (
                    <p className="px-2 pb-2 text-sm text-destructive" role="alert">
                        No se pudo cargar la actividad del mes. Los días se pueden abrir igual.
                    </p>
                ) : null}
                {children}
            </SystemWindow>
        </main>
    );
}
