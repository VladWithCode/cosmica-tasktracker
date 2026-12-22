import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { CalendarDays, Plus } from "lucide-react";
import { WeekStrip } from "@/components/calendar/WeekStrip";
import { DayNavHeader, dayNavNeutralAction, dayNavPrimaryAction } from "@/components/layout/DayNavHeader";
import { NoteCard } from "@/components/notes/NoteCard";
import { QuickNoteDialog } from "@/components/notes/QuickNoteDialog";
import { SystemError } from "@/components/system/SystemError";
import { SystemWindow } from "@/components/system/SystemWindow";
import { Button } from "@/components/ui/button";
import { useNoteMarkers } from "@/hooks/useDayMarkers";
import { addDays, formatDayWithoutYear, todayDateString, weekDays } from "@/lib/date";
import { getNotesOpts } from "@/queries/notes";
import { useHiddenItemsStore } from "@/stores/hiddenItems";

export function NotesDay({ date }: { date: string }) {
    const navigate = useNavigate();
    const { data, error, isError, isPending, refetch } = useQuery(getNotesOpts(date));
    const deletedIds = useHiddenItemsStore((state) => state.ids);
    const week = weekDays(date);
    const markers = useNoteMarkers({ from: week[0]!, to: week[6]! });
    const [isCreating, setIsCreating] = useState(false);

    // The server stamps a new note with the current day, whatever day is open.
    const isToday = date === todayDateString();
    const notes = data?.filter((note) => !deletedIds.has(note.id));

    const goToDate = (next: string) => void navigate({ to: "/notes/history", search: { date: next } });

    return (
        <main className="mx-auto min-h-full max-w-3xl px-4 pb-28 sm:px-6">
            <DayNavHeader
                actions={
                    isToday ? (
                        <button
                            aria-label="Nueva entrada"
                            className={dayNavPrimaryAction}
                            onClick={() => setIsCreating(true)}
                            type="button"
                        >
                            <Plus aria-hidden className="size-5" />
                        </button>
                    ) : undefined
                }
                date={date}
                leading={
                    <Link
                        aria-label="Ver calendario"
                        className={dayNavNeutralAction}
                        search={{}}
                        to="/notes/history"
                    >
                        <CalendarDays aria-hidden className="size-5" />
                    </Link>
                }
                onNext={() => goToDate(addDays(date, 1))}
                onPrev={() => goToDate(addDays(date, -1))}
            />
            <div className="mb-4">
                <WeekStrip date={date} markers={markers.byDate} onSelectDate={goToDate} />
            </div>

            {isError ? (
                <SystemError message={error.message} onRetry={() => void refetch()} />
            ) : (
                <SystemWindow
                    actions={
                        isToday ? null : (
                            <Button
                                onClick={() => void navigate({ to: "/notes" })}
                                size="touch"
                                type="button"
                                variant="outline"
                            >
                                Hoy
                            </Button>
                        )
                    }
                    glow="md"
                    subtitle={`Tus notas · ${formatDayWithoutYear(date)}`}
                    title="Bitácora"
                >
                    {isPending ? (
                        <div aria-label="Cargando datos del Sistema" className="space-y-3" role="status">
                            {[0, 1, 2].map((row) => (
                                <div className="h-24 animate-pulse rounded-sm bg-muted" key={row} />
                            ))}
                        </div>
                    ) : null}
                    {notes?.length === 0 ? (
                        <div aria-live="polite" className="py-6 text-center">
                            <p className="text-lg font-semibold text-foreground">
                                {isToday ? "Aún no hay entradas de hoy." : "No hay entradas de este día."}
                            </p>
                            {isToday ? (
                                <Button
                                    className="mt-5"
                                    onClick={() => setIsCreating(true)}
                                    size="touch"
                                    type="button"
                                >
                                    <Plus aria-hidden />
                                    Escribir la primera
                                </Button>
                            ) : (
                                <p className="mt-2 text-sm text-muted-foreground">
                                    Solo se pueden añadir entradas al día de hoy.
                                </p>
                            )}
                        </div>
                    ) : null}
                    {notes && notes.length > 0 ? (
                        <ul className="space-y-3">
                            {notes.map((note) => (
                                <li key={note.id}>
                                    <NoteCard note={note} />
                                </li>
                            ))}
                        </ul>
                    ) : null}
                </SystemWindow>
            )}
            <QuickNoteDialog onOpenChange={setIsCreating} open={isCreating} />
        </main>
    );
}
