/** How small the 3D character gets in the corner while the page scrolls. */
export const SMALLEST_STAGE_SCALE = 0.4;

export interface CharacterSkill {
    name: string;
    level: number | "MÁX";
}

/** Example values. Nothing in the app calculates them yet. */
export const exampleCharacter = {
    level: 12,
    job: "Guardián de la rutina",
    title: "Vencedor de la pereza (+1)",
    condition: [
        ["Vida", "2,406"],
        ["Maná", "519"],
        ["Fatiga", "0"],
    ],
    attributes: [
        ["Fuerza", "48"],
        ["Vitalidad", "41"],
        ["Agilidad", "45"],
        ["Inteligencia", "52"],
        ["Percepción", "36"],
        ["Puntos libres", "0"],
        ["Reducción de daño", "12%"],
    ],
    passiveSkills: [
        { name: "Constancia", level: "MÁX" },
        { name: "Tenacidad", level: 1 },
        { name: "Enfoque avanzado", level: 2 },
    ],
    activeSkills: [
        { name: "Impulso", level: "MÁX" },
        { name: "Golpe crítico", level: "MÁX" },
        { name: "Determinación", level: 1 },
        { name: "Doble tarea", level: 2 },
        { name: "Modo silencio", level: 2 },
        { name: "Voz de mando", level: 2 },
    ],
} satisfies {
    level: number;
    job: string;
    title: string;
    condition: Array<[label: string, value: string]>;
    attributes: Array<[label: string, value: string]>;
    passiveSkills: CharacterSkill[];
    activeSkills: CharacterSkill[];
};
