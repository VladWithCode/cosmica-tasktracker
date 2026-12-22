import { CalendarDays, ChartColumn, NotebookPen, Repeat, Swords, type LucideIcon } from "lucide-react";

export interface NavItem {
    label: string;
    to: "/tasks" | "/agenda" | "/notes" | "/schedules" | "/stats";
    icon: LucideIcon;
}

export const primaryNav: NavItem[] = [
    { label: "Misiones", to: "/tasks", icon: Swords },
    { label: "Itinerario", to: "/agenda", icon: CalendarDays },
    { label: "Bitácora", to: "/notes", icon: NotebookPen },
    { label: "Habilidades", to: "/schedules", icon: Repeat },
    { label: "Estado", to: "/stats", icon: ChartColumn },
];
