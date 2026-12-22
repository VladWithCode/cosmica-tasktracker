import type { ReactNode } from "react";
import { SystemWindow } from "@/components/system/SystemWindow";
import { exampleCharacter, type CharacterSkill } from "@/lib/character";
import { cn } from "@/lib/utils";

export function CharacterStats({ name }: { name: string }) {
    const { activeSkills, attributes, condition, job, level, passiveSkills, title } =
        exampleCharacter;

    return (
        <SystemWindow
            bodyClassName="divide-y divide-primary/50 py-0"
            glow="md"
            subtitle="Tus atributos y talentos · valores de ejemplo"
            title="Personaje"
        >
            <StatSection label="Identidad">
                <StatList
                    className="grid-cols-1"
                    stats={[
                        ["Nombre", name],
                        ["Nivel", String(level)],
                        ["Clase", job],
                        ["Título", title],
                    ]}
                />
            </StatSection>
            <StatSection label="Condición">
                <StatList stats={condition} />
            </StatSection>
            <StatSection label="Atributos">
                <StatList stats={attributes} />
            </StatSection>
            <StatSection isLabelVisible label="Talentos pasivos">
                <SkillList skills={passiveSkills} />
            </StatSection>
            <StatSection isLabelVisible label="Talentos activos">
                <SkillList skills={activeSkills} />
            </StatSection>
        </SystemWindow>
    );
}

interface StatSectionProps {
    children: ReactNode;
    isLabelVisible?: boolean;
    label: string;
}

function StatSection({ children, isLabelVisible = false, label }: StatSectionProps) {
    return (
        <section className="py-4">
            <h3
                className={
                    isLabelVisible
                        ? "mb-3 text-xs font-bold uppercase tracking-[0.14em] text-primary-text"
                        : "sr-only"
                }
            >
                {label}
            </h3>
            {children}
        </section>
    );
}

interface StatListProps {
    className?: string;
    stats: Array<[label: string, value: string]>;
}

function StatList({ className, stats }: StatListProps) {
    return (
        <dl className={cn("grid grid-cols-2 gap-x-4 gap-y-2.5", className)}>
            {stats.map(([label, value]) => (
                <div className="flex min-w-0 flex-wrap items-baseline gap-x-2" key={label}>
                    <dt className="text-sm text-muted-foreground">{label}</dt>
                    <dd className="min-w-0 break-words font-bold tabular-nums text-foreground">
                        {value}
                    </dd>
                </div>
            ))}
        </dl>
    );
}

function SkillList({ skills }: { skills: CharacterSkill[] }) {
    return (
        <ul className="grid grid-cols-2 gap-x-4 gap-y-2.5">
            {skills.map(({ level, name }) => (
                <li className="flex flex-wrap items-baseline gap-x-2" key={name}>
                    <span className="font-semibold text-foreground">{name}</span>
                    <span className="text-sm tabular-nums text-muted-foreground">Nv. {level}</span>
                </li>
            ))}
        </ul>
    );
}
