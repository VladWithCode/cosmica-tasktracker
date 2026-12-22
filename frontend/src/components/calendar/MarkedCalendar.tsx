import { createContext, useContext, useEffect, useRef, type ComponentProps } from "react";
import type { DayButton, Formatters } from "react-day-picker";
import { es } from "react-day-picker/locale";
import { Calendar } from "@/components/ui/calendar";
import type { DayMarker, DayMarkers, DayMarkerTone, DayRange } from "@/hooks/useDayMarkers";
import { parseDateString, todayDateString, toDateString, weekDays } from "@/lib/date";
import { cn } from "@/lib/utils";

export function firstOfMonth(date: string): Date {
    const day = parseDateString(date);
    return new Date(day.getFullYear(), day.getMonth(), 1);
}

/** The days a month grid shows, which include whole weeks of the neighbouring months. */
export function monthGridRange(month: Date): DayRange {
    const last = new Date(month.getFullYear(), month.getMonth() + 1, 0);
    return { from: weekDays(toDateString(month))[0]!, to: weekDays(toDateString(last))[6]! };
}

interface MarkedCalendarProps {
    captionLayout?: ComponentProps<typeof Calendar>["captionLayout"];
    className?: string;
    classNames?: ComponentProps<typeof Calendar>["classNames"];
    endMonth?: Date;
    formatters?: Partial<Formatters>;
    hideNavigation?: boolean;
    markers: DayMarkers;
    month: Date;
    onMonthChange: (month: Date) => void;
    onSelectDate: (date: string) => void;
    /** `YYYY-MM-DD` day shown as selected. */
    selectedDate?: string;
    startMonth?: Date;
}

/** Month grid with the activity of each day. */
export function MarkedCalendar({
    className,
    markers,
    onSelectDate,
    selectedDate,
    ...props
}: MarkedCalendarProps) {
    return (
        <MarkersContext value={markers.byDate}>
            <Calendar
                {...props}
                aria-busy={markers.isFetching}
                className={cn("mx-auto w-full bg-transparent", className)}
                components={calendarComponents}
                locale={es}
                mode="single"
                onSelect={(date) => date && onSelectDate(toDateString(date))}
                selected={selectedDate ? parseDateString(selectedDate) : undefined}
                showOutsideDays
                today={parseDateString(todayDateString())}
            />
        </MarkersContext>
    );
}

const badgeClass: Record<DayMarkerTone, string> = {
    complete: "border-success/50 text-success",
    active: "border-primary/40 text-primary-text",
    muted: "border-border text-muted-foreground",
};

const MarkersContext = createContext<DayMarkers["byDate"]>(new Map<string, DayMarker>());

/** Stable, so a selection does not remount the buttons and drop the keyboard focus. */
const calendarComponents = { DayButton: MarkedDayButton };

function MarkedDayButton({
    className,
    day,
    modifiers,
    children,
    "aria-label": label,
    ...props
}: ComponentProps<typeof DayButton>) {
    const ref = useRef<HTMLButtonElement>(null);
    useEffect(() => {
        if (modifiers.focused) ref.current?.focus();
    }, [modifiers.focused]);

    const marker = useContext(MarkersContext).get(toDateString(day.date));

    return (
        <button
            {...props}
            aria-label={marker ? `${label}, ${marker.label}` : label}
            className={cn(
                "flex size-full min-h-11 flex-col items-center justify-center gap-1 rounded-sm border border-transparent text-sm tabular-nums transition-colors duration-150 hover:bg-secondary",
                modifiers.outside && "text-muted-foreground",
                modifiers.today && "font-bold text-primary-text",
                modifiers.selected &&
                    "border-primary bg-secondary font-bold text-primary-text shadow-glow-sm",
                className,
            )}
            ref={ref}
            type="button"
        >
            <span className={cn("leading-none", modifiers.today && "underline underline-offset-4")}>
                {children}
            </span>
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
