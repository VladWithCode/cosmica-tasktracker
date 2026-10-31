import { Toaster as Sonner, type ToasterProps } from "sonner";
import { useTheme } from "@/hooks/useTheme";

const Toaster = ({ ...props }: ToasterProps) => {
    const { resolved } = useTheme();

    return (
        <Sonner
            theme={resolved}
            className="toaster group"
            position="top-center"
            offset={{ top: "4.5rem" }}
            mobileOffset={{ top: "4.5rem" }}
            style={
                {
                    "--normal-bg": "var(--card)",
                    "--normal-text": "var(--card-foreground)",
                    "--normal-border": "color-mix(in oklch, var(--primary) 50%, transparent)",
                    "--border-radius": "var(--radius)",
                } as React.CSSProperties
            }
            toastOptions={{
                classNames: {
                    toast: "group/toast font-sans shadow-glow-sm data-[type=error]:border-destructive/60 data-[type=error]:[--glow:var(--destructive)] data-[type=warning]:border-warning/60 data-[type=warning]:[--glow:var(--warning)]",
                    title: "font-semibold before:mb-1 before:block before:font-display before:text-xs before:font-bold before:tracking-[0.18em] before:text-primary-text before:content-['[_AVISO_]'] group-data-[type=error]/toast:before:text-destructive group-data-[type=error]/toast:before:content-['[_ALERTA_]'] group-data-[type=warning]/toast:before:text-warning group-data-[type=warning]/toast:before:content-['[_ALERTA_]']",
                    description: "text-muted-foreground",
                    icon: "text-primary-text group-data-[type=error]/toast:text-destructive group-data-[type=warning]/toast:text-warning",
                },
            }}
            {...props}
        />
    );
};

export { Toaster };
