import { useState, type ComponentProps } from "react";
import { Eye, EyeOff } from "lucide-react";
import { fieldClass } from "@/components/system/Field";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export function PasswordInput(props: Omit<ComponentProps<"input">, "type" | "className">) {
    const [isVisible, setIsVisible] = useState(false);
    const Icon = isVisible ? EyeOff : Eye;

    return (
        <div className="relative">
            <Input
                {...props}
                className={cn(fieldClass, "pr-12")}
                type={isVisible ? "text" : "password"}
            />
            <button
                aria-label={isVisible ? "Ocultar contraseña" : "Mostrar contraseña"}
                className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-sm text-muted-foreground transition-colors duration-150 hover:text-primary-text"
                onClick={() => setIsVisible((current) => !current)}
                type="button"
            >
                <Icon aria-hidden className="size-5" />
            </button>
        </div>
    );
}
