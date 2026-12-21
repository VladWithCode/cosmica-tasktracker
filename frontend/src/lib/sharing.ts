import type { SharingAccessLevel } from "@/types/sharing";

export const accessLevelOptions: Array<{ value: SharingAccessLevel; label: string; hint: string }> = [
    { value: "view", label: "Ver", hint: "Ve tus misiones y habilidades." },
    { value: "ping_only", label: "Ver y recordar", hint: "Además te envía recordatorios." },
    {
        value: "manage",
        label: "Gestionar",
        hint: "Además crea habilidades para ti y actualiza tus misiones.",
    },
];

export function accessLevelLabel(level: SharingAccessLevel): string {
    return accessLevelOptions.find((option) => option.value === level)?.label ?? level;
}
