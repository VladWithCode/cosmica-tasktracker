import { cn } from "@/lib/utils";

const links = [
    { href: "/about.html", label: "Acerca de" },
    { href: "/privacy.html", label: "Privacidad" },
    { href: "/terms.html", label: "Términos" },
];

/** The targets are static files in `public/`, so they need no session or JavaScript. */
export function LegalLinks({ className }: { className?: string }) {
    return (
        <nav
            aria-label="Información legal"
            className={cn("flex flex-wrap justify-center gap-x-5", className)}
        >
            {links.map(({ href, label }) => (
                <a
                    className="inline-flex min-h-11 items-center text-sm text-muted-foreground underline underline-offset-4 hover:text-primary-text"
                    href={href}
                    key={href}
                >
                    {label}
                </a>
            ))}
        </nav>
    );
}
