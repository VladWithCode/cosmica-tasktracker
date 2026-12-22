import type { ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

interface SubmitButtonProps {
    pending: boolean;
    disabled?: boolean;
    className?: string;
    children: ReactNode;
}

export function SubmitButton({ pending, disabled = false, className, children }: SubmitButtonProps) {
    return (
        <Button className={className} disabled={pending || disabled} size="touch" type="submit">
            {pending ? <Loader2 aria-hidden className="animate-spin" /> : null}
            {children}
        </Button>
    );
}
