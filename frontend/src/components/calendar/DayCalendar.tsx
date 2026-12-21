import { useEffect, useMemo, useRef, useState, type ComponentProps } from "react";
import type { DayButton } from "react-day-picker";
import { es } from "react-day-picker/locale";
import { SystemWindow } from "@/components/system/SystemWindow";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import type { DayMarker, DayMarkers, DayMarkerTone, DayRange } from "@/hooks/useDayMarkers";
import { parseDateString, todayDateString, toDateString, weekDays } from "@/lib/date";
import { cn } from "@/lib/utils";

function firstOfMonth(date: string): Date {
    const day = parseDateString(date);
    return new Date(day.getFullYear(), day.getMonth(), 1);
}

/** Month state plus the days on screen, which include whole weeks of the neighbouring months. */
export function useCalendarMonth() {
    const [month, setMonth] = useState(() => firstOfMonth(todayDateString()));
    const range = useMemo((): DayRange => {
        const last = new Date(month.getFullYear(), month.getMonth() + 1, 0);
        return { from: weekDays(toDateString(month))[0]!, to: weekDays(toDateString(last))[6]! };
    }, [month]);
    return { month, setMonth, range };
}

interface DayCalendarProps {
    title: string;
    subtitle: string;
    month: Date;
    onMonthChange: (month: Date) => void;
    onSelectDate: (date: string) => void;
    markers: DayMarkers;
}

export function DayCalendar({
    title,
    subtitle,
    month,
    onMonthChange,
    onSelectDate,
    markers,
}: DayCalendarProps) {
    const today = todayDateString();
    const year = parseDateString(today).getFullYear();

    return (
        <main className="mx-auto min-h-full max-w-3xl px-4 pb-36 pt-6 sm:px-6">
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
                <Calendar
                    aria-busy={markers.isFetching}
                    captionLayout="dropdown"
                    className="mx-auto w-full bg-transparent p-1 [--cell-size:--spacing(11)]"
                    components={{
                        DayButton: (props) => <MarkedDayButton {...props} markers={markers.byDate} />,
                    }}
                    endMonth={new Date(year + 5, 11, 1)}
                    formatters={{
                        formatMonthDropdown: (date) => date.toLocaleString("es-MX", { month: "long" }),
                    }}
                    locale={es}
                    mode="single"
                    month={month}
                    onMonthChange={onMonthChange}
                    onSelect={(date) => date && onSelectDate(toDateString(date))}
                    showOutsideDays
                    startMonth={new Date(year - 5, 0, 1)}
                    today={parseDateString(today)}
                />
                {markers.isError ? (
                    <p className="px-2 pb-2 text-sm text-destructive" role="alert">
                        No se pudo cargar la actividad del mes. Los días se pueden abrir igual.
                    </p>
                ) : null}
            </SystemWindow>
        </main>
    );
}

const badgeClass: Record<DayMarkerTone, string> = {
    complete: "border-success/50 text-success",
    active: "border-primary/40 text-primary-text",
    muted: "border-border text-muted-foreground",
};

type MarkedDayButtonProps = ComponentProps<typeof DayButton> & {
    markers: Map<string, DayMarker>;
};

function MarkedDayButton({
    className,
    day,
    modifiers,
    markers,
    children,
    "aria-label": label,
    ...props
}: MarkedDayButtonProps) {
    const ref = useRef<HTMLButtonElement>(null);
    useEffect(() => {
        if (modifiers.focused) ref.current?.focus();
    }, [modifiers.focused]);

    const marker = markers.get(toDateString(day.date));

    return (
        <button
            {...props}
            aria-label={marker ? `${label}, ${marker.label}` : label}
            className={cn(
                "flex size-full min-h-11 flex-col items-center justify-center gap-1 rounded-sm border border-transparent text-sm tabular-nums transition-colors duration-150 hover:bg-secondary",
                modifiers.today && "border-primary font-bold text-primary-text",
                modifiers.outside && "text-muted-foreground",
                className,
            )}
            ref={ref}
            type="button"
        >
            <span className="leading-none">{children}</span>
            {marker ? (
                <span
                    className={cn(
                        "min-w-5 rounded-sm border px-1 py-0.5 text-[0.6875rem] font-bold leading-none",
                        badgeClass[marker.tone],
                    )}
                >
                    {marker.count}
                </span>
            ) : null}
        </button>
    );
}
