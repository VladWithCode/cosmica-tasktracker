import { useState } from "react";
import { Check, ChevronsUpDown, Plus } from "lucide-react";
import type { FieldControlProps } from "@/components/system/Field";
import { Command, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { nameKey } from "@/lib/market";
import { cn } from "@/lib/utils";

export interface ComboboxOption {
    id: string;
    name: string;
    /** Archived options only show up when the search finds them. */
    archived: boolean;
}

interface ComboboxProps {
    control: FieldControlProps;
    label: string;
    options: ComboboxOption[];
    /** Empty while nothing is chosen, or when the name is a new one. */
    selectedId: string;
    selectedName: string;
    placeholder: string;
    searchPlaceholder: string;
    onSelect: (id: string) => void;
    onCreate: (name: string) => void;
}

const maxResults = 50;

/** Picks an option by typing part of its name, or a new name when none matches. */
export function Combobox({
    control,
    label,
    options,
    selectedId,
    selectedName,
    placeholder,
    searchPlaceholder,
    onSelect,
    onCreate,
}: ComboboxProps) {
    const [isOpen, setIsOpen] = useState(false);
    const [search, setSearch] = useState("");

    const key = nameKey(search);
    const results = options
        .filter((option) => (key ? nameKey(option.name).includes(key) : !option.archived))
        .slice(0, maxResults);
    const isNew = key !== "" && !options.some((option) => nameKey(option.name) === key);

    const changeOpen = (open: boolean) => {
        setIsOpen(open);
        setSearch("");
    };

    return (
        <Popover onOpenChange={changeOpen} open={isOpen}>
            <PopoverTrigger
                {...control}
                aria-label={selectedName ? `${label}: ${selectedName}` : label}
                className="flex h-11 w-full items-center justify-between gap-2 rounded-sm border border-input bg-transparent px-3 text-left text-base shadow-xs outline-none transition-[color,box-shadow] focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-invalid:border-destructive dark:bg-input/30 md:text-sm"
            >
                <span className={cn("truncate", !selectedName && "text-muted-foreground")}>
                    {selectedName || placeholder}
                </span>
                <ChevronsUpDown aria-hidden className="size-4 shrink-0 text-muted-foreground" />
            </PopoverTrigger>
            <PopoverContent
                align="start"
                className="w-(--radix-popover-trigger-width) rounded-sm border-primary/40 p-0"
            >
                <Command label={label} shouldFilter={false}>
                    <CommandInput
                        maxLength={120}
                        onValueChange={setSearch}
                        placeholder={searchPlaceholder}
                        value={search}
                    />
                    <CommandList>
                        {results.map((option) => (
                            <CommandItem
                                key={option.id}
                                onSelect={() => {
                                    onSelect(option.id);
                                    changeOpen(false);
                                }}
                                value={option.id}
                            >
                                <span className="min-w-0 flex-1 break-words">{option.name}</span>
                                {option.archived ? (
                                    <span className="text-xs text-muted-foreground">Archivado</span>
                                ) : null}
                                {option.id === selectedId ? <Check aria-hidden /> : null}
                            </CommandItem>
                        ))}
                        {isNew ? (
                            <CommandItem
                                onSelect={() => {
                                    onCreate(search.trim().replace(/\s+/g, " "));
                                    changeOpen(false);
                                }}
                                value="new"
                            >
                                <Plus aria-hidden />
                                <span className="min-w-0 flex-1 break-words">
                                    Agregar «{search.trim()}»
                                </span>
                            </CommandItem>
                        ) : null}
                        {results.length === 0 && !isNew ? (
                            <p className="px-2 py-4 text-center text-sm text-muted-foreground">
                                Escribe un nombre para agregarlo.
                            </p>
                        ) : null}
                    </CommandList>
                </Command>
            </PopoverContent>
        </Popover>
    );
}
