import { useEffect, useLayoutEffect, useRef, type ComponentProps } from "react";
import { WeekStrip } from "@/components/calendar/WeekStrip";
import { addDays } from "@/lib/date";

const SETTLE_MS = 100;

/**
 * Week strip between its two neighbour weeks. A swipe to one of them selects
 * the same weekday there; the scroll then returns to the middle, which by then
 * shows that week.
 */
export function SwipeableWeek({ date, markers, onSelectDate }: ComponentProps<typeof WeekStrip>) {
    const scrollerRef = useRef<HTMLDivElement>(null);
    const settleTimer = useRef<number>(undefined);

    useLayoutEffect(() => {
        const scroller = scrollerRef.current!;
        scroller.scrollLeft = scroller.clientWidth;
    }, [date]);

    useEffect(() => () => window.clearTimeout(settleTimer.current), []);

    const selectSettledWeek = () => {
        const scroller = scrollerRef.current!;
        const page = scroller.scrollLeft / scroller.clientWidth;
        const settledPage = Math.round(page);
        if (settledPage !== 1 && Math.abs(page - settledPage) < 0.02) {
            onSelectDate(addDays(date, (settledPage - 1) * 7));
        }
    };

    return (
        <div
            className="-mx-1 flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            onScroll={() => {
                window.clearTimeout(settleTimer.current);
                settleTimer.current = window.setTimeout(selectSettledWeek, SETTLE_MS);
            }}
            ref={scrollerRef}
        >
            {[-7, 0, 7].map((offset) => (
                <div
                    className="w-full shrink-0 snap-center snap-always px-1 py-1.5"
                    inert={offset !== 0}
                    key={offset}
                >
                    <WeekStrip
                        date={addDays(date, offset)}
                        markers={markers}
                        onSelectDate={onSelectDate}
                    />
                </div>
            ))}
        </div>
    );
}
