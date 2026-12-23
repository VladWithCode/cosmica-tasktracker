import { CalendarDays, ChartColumn, NotebookPen, PersonStanding, Repeat, ShoppingCart, Swords, type LucideIcon } from "lucide-react";

export interface NavItem {
    label: string;
    to: "/tasks" | "/agenda" | "/notes" | "/schedules" | "/market" | "/stats" | "/character";
    icon: LucideIcon;
}

export const primaryNav: NavItem[] = [
    { label: "Misiones", to: "/tasks", icon: Swords },
    { label: "Itinerario", to: "/agenda", icon: CalendarDays },
    { label: "Bitácora", to: "/notes", icon: NotebookPen },
    { label: "Habilidades", to: "/schedules", icon: Repeat },
    { label: "Mercado", to: "/market", icon: ShoppingCart },
    { label: "Estado", to: "/stats", icon: ChartColumn },
    { label: "Personaje", to: "/character", icon: PersonStanding },
];
