import { Minus, Plus } from "lucide-react";

const buttonClass =
    "flex size-11 shrink-0 items-center justify-center rounded-sm border border-primary/40 text-primary-text transition-colors duration-150 hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-40";

interface CounterButtonsProps {
    currentCount: number;
    targetCount: number;
    title: string;
    onChange: (count: number) => void;
}

export function CounterButtons({ currentCount, targetCount, title, onChange }: CounterButtonsProps) {
    return (
        <div className="flex gap-2">
            <button
                aria-label={`Restar uno a ${title}`}
                className={buttonClass}
                disabled={currentCount <= 0}
                onClick={() => onChange(currentCount - 1)}
                type="button"
            >
                <Minus aria-hidden className="size-4" />
            </button>
            <button
                aria-label={`Sumar uno a ${title}`}
                className={buttonClass}
                disabled={currentCount >= targetCount}
                onClick={() => onChange(currentCount + 1)}
                type="button"
            >
                <Plus aria-hidden className="size-4" />
            </button>
        </div>
    );
}
