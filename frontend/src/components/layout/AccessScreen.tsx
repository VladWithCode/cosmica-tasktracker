import type { ReactNode } from "react";
import { LegalLinks } from "@/components/layout/LegalLinks";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { SystemWindow } from "@/components/system/SystemWindow";

interface AccessScreenProps {
    title: string;
    subtitle: string;
    footer: ReactNode;
    children: ReactNode;
}

/** Frame of the screens outside a session, without navigation. */
export function AccessScreen({ title, subtitle, footer, children }: AccessScreenProps) {
    return (
        <main className="bg-hud-grid h-dvh overflow-y-auto font-sans text-foreground selection:bg-primary selection:text-primary-foreground">
            <div className="mx-auto flex min-h-full max-w-md flex-col justify-center gap-6 px-4 py-10">
                <div className="flex items-center justify-between gap-4">
                    <h1 className="text-glow font-display text-2xl font-bold uppercase tracking-[0.2em] text-primary-text">
                        Cosmica
                        <span className="block font-sans text-xs font-semibold tracking-[0.2em] text-muted-foreground">
                            Tasktracker
                        </span>
                    </h1>
                    <ThemeToggle />
                </div>
                <SystemWindow glow="md" subtitle={subtitle} title={title}>
                    {children}
                </SystemWindow>
                <div className="text-center text-sm text-muted-foreground">
                    <p>{footer}</p>
                    <LegalLinks />
                </div>
            </div>
        </main>
    );
}
