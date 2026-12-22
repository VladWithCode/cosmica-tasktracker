import { useId, useState } from "react";
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { firstOfMonth, MarkedCalendar, monthGridRange } from "@/components/calendar/MarkedCalendar";
import { SwipeableWeek } from "@/components/calendar/SwipeableWeek";
import { weekdayLetters } from "@/components/calendar/WeekStrip";
import { Button } from "@/components/ui/button";
import { useTaskMarkers } from "@/hooks/useDayMarkers";
import { addDays, formatMonth, shiftMonth, todayDateString, weekDays } from "@/lib/date";
import { cn } from "@/lib/utils";

interface AgendaDatePickerProps {
    /** `YYYY-MM-DD` day in view. It also decides the week or month on screen. */
    date: string;
    onSelectDate: (date: string) => void;
    ownerId: string | null;
}

/** The week of the day in view, which opens into its whole month. */
export function AgendaDatePicker({ date, onSelectDate, ownerId }: AgendaDatePickerProps) {
    const [isMonthOpen, setIsMonthOpen] = useState(false);
    const gridId = useId();
    const month = firstOfMonth(date);
    const range = isMonthOpen
        ? monthGridRange(month)
        : { from: weekDays(addDays(date, -7))[0]!, to: weekDays(addDays(date, 7))[6]! };
    const markers = useTaskMarkers(range, ownerId);
    const today = todayDateString();

    const step = (direction: 1 | -1) =>
        onSelectDate(isMonthOpen ? shiftMonth(date, direction) : addDays(date, direction * 7));

    return (
        <section
            aria-label="Elegir día"
            className="top-0 z-20 border-b border-primary/30 bg-card/95 backdrop-blur-md [@media(min-height:40rem)]:sticky"
        >
            <div className="mx-auto max-w-3xl px-4 pb-1.5 pt-1 sm:px-6">
                <div className="flex items-center">
                    <button
                        aria-controls={gridId}
                        aria-expanded={isMonthOpen}
                        className="-ml-2 mr-auto flex min-h-11 min-w-0 items-center gap-1.5 rounded-sm px-2 font-bold text-primary-text transition-colors duration-150 hover:bg-secondary"
                        onClick={() => setIsMonthOpen((open) => !open)}
                        type="button"
                    >
                        <span className="truncate">{formatMonth(date)}</span>
                        <ChevronDown
                            aria-hidden
                            className={cn(
                                "size-4 shrink-0 transition-transform duration-200",
                                isMonthOpen && "rotate-180",
                            )}
                        />
                    </button>
                    {date === today ? null : (
                        <Button
                            className="px-2"
                            onClick={() => onSelectDate(today)}
                            size="touch"
                            type="button"
                            variant="ghost"
                        >
                            Hoy
                        </Button>
                    )}
                    <Button
                        aria-label={isMonthOpen ? "Mes anterior" : "Semana anterior"}
                        className="w-11 px-0 text-primary-text"
                        onClick={() => step(-1)}
                        size="touch"
                        type="button"
                        variant="ghost"
                    >
                        <ChevronLeft aria-hidden className="size-5" />
                    </Button>
                    <Button
                        aria-label={isMonthOpen ? "Mes siguiente" : "Semana siguiente"}
                        className="-mr-2 w-11 px-0 text-primary-text"
                        onClick={() => step(1)}
                        size="touch"
                        type="button"
                        variant="ghost"
                    >
                        <ChevronRight aria-hidden className="size-5" />
                    </Button>
                </div>
                <div id={gridId}>
                    {isMonthOpen ? (
                        <div className="grid grid-rows-[1fr] transition-[grid-template-rows,opacity] duration-200 ease-out starting:grid-rows-[0fr] starting:opacity-0">
                            <div className="-mx-1 overflow-hidden px-1">
                                <MarkedCalendar
                                    className="px-0 py-1"
                                    classNames={{
                                        month: "w-full",
                                        month_caption: "sr-only",
                                        month_grid: "w-full",
                                        today: "",
                                        week: "mt-1 flex w-full gap-1 sm:gap-2",
                                        weekdays: "flex gap-1 sm:gap-2",
                                        day: "h-12 flex-1 p-0 text-center",
                                    }}
                                    formatters={{
                                        formatWeekdayName: (day) => weekdayLetters[(day.getDay() + 6) % 7]!,
                                    }}
                                    hideNavigation
                                    markers={markers}
                                    month={month}
                                    onMonthChange={(next) => {
                                        const months =
                                            (next.getFullYear() - month.getFullYear()) * 12 +
                                            next.getMonth() -
                                            month.getMonth();
                                        onSelectDate(shiftMonth(date, months));
                                    }}
                                    onSelectDate={onSelectDate}
                                    selectedDate={date}
                                />
                            </div>
                        </div>
                    ) : (
                        <SwipeableWeek date={date} markers={markers.byDate} onSelectDate={onSelectDate} />
                    )}
                </div>
                {markers.isError ? (
                    <p className="pb-1 text-sm text-destructive" role="alert">
                        No se pudo cargar la actividad. Los días se pueden abrir igual.
                    </p>
                ) : null}
            </div>
        </section>
    );
}
