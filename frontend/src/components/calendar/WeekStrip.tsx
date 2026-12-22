import type { DayMarker, DayMarkerTone } from "@/hooks/useDayMarkers";
import { formatDayLong, parseDateString, todayDateString, weekDays } from "@/lib/date";
import { cn } from "@/lib/utils";

export const weekdayLetters = ["L", "M", "X", "J", "V", "S", "D"];

const markClass: Record<DayMarkerTone, string> = {
    complete: "bg-success",
    active: "bg-primary",
    muted: "bg-muted-foreground/60",
};

interface WeekStripProps {
    /** `YYYY-MM-DD` day in view. The strip shows its whole week. */
    date: string;
    markers: Map<string, DayMarker>;
    onSelectDate: (date: string) => void;
}

export function WeekStrip({ date, markers, onSelectDate }: WeekStripProps) {
    const today = todayDateString();

    return (
        <div aria-label="Días de la semana" className="grid grid-cols-7 gap-1 sm:gap-2" role="group">
            {weekDays(date).map((day, index) => {
                const isSelected = day === date;
                const marker = markers.get(day);
                const label = [formatDayLong(day), day === today && "hoy", marker?.label]
                    .filter(Boolean)
                    .join(", ");
                return (
                    <button
                        aria-label={label}
                        aria-pressed={isSelected}
                        className={cn(
                            "flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-sm border transition-colors duration-150",
                            isSelected
                                ? "border-primary bg-secondary text-primary-text shadow-glow-sm"
                                : "border-primary/25 bg-card text-foreground hover:bg-secondary",
                        )}
                        key={day}
                        onClick={() => onSelectDate(day)}
                        type="button"
                    >
                        <span className="text-xs text-muted-foreground">{weekdayLetters[index]}</span>
                        <span
                            className={cn(
                                "text-sm tabular-nums",
                                isSelected || day === today ? "font-bold" : "font-medium",
                                day === today && "text-primary-text underline underline-offset-4",
                            )}
                        >
                            {parseDateString(day).getDate()}
                        </span>
                        <span className={cn("size-1.5", marker && markClass[marker.tone])} />
                    </button>
                );
            })}
        </div>
    );
}
