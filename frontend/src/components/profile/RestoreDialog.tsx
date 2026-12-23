import { Loader2 } from "lucide-react";
import { SystemDialog } from "@/components/system/SystemDialog";
import { Button } from "@/components/ui/button";
import { useRestoreBackup } from "@/queries/backup";
import type { BackupCount, BackupReport, BackupResult, BackupSource } from "@/types/backup";

/** The ending makes the count agree with the gender of the label. */
const sections: Array<[key: keyof BackupResult, label: string, ending: "a" | "o"]> = [
    ["schedules", "Habilidades", "a"],
    ["tasks", "Misiones", "a"],
    ["completions", "Misiones completadas", "a"],
    ["notes", "Entradas de bitácora", "a"],
    ["stores", "Tiendas", "a"],
    ["products", "Productos", "o"],
    ["tickets", "Tickets de compra", "o"],
    ["shopping_list", "Productos en tu lista", "o"],
];

export interface ReviewedBackup {
    source: BackupSource;
    report: BackupReport;
}

interface RestoreDialogProps {
    reviewed: ReviewedBackup;
    onClose: () => void;
}

export function RestoreDialog({ reviewed, onClose }: RestoreDialogProps) {
    const restore = useRestoreBackup();
    const { source, report } = reviewed;
    const hasNew = sections.some(([key]) => report.result[key].new > 0);

    return (
        <SystemDialog
            description={restoreHint(report.result)}
            onOpenChange={(open) => (open || restore.isPending ? undefined : onClose())}
            open
            title="Restaurar respaldo"
        >
            <div className="space-y-4">
                <p className="text-sm text-foreground">
                    Creado el {formatDate(report.exported_at)}.
                </p>
                <dl className="divide-y divide-primary/25 rounded-sm border border-primary/25 px-3">
                    {sections.map(([key, label, ending]) => (
                        <div className="flex items-baseline justify-between gap-3 py-2" key={key}>
                            <dt className="text-sm text-muted-foreground">{label}</dt>
                            <dd className="text-right text-sm font-semibold tabular-nums text-foreground">
                                {countLabel(report.result[key], ending)}
                            </dd>
                        </div>
                    ))}
                </dl>
                <div className="flex flex-wrap justify-end gap-2">
                    <Button
                        disabled={restore.isPending}
                        onClick={onClose}
                        size="touch"
                        type="button"
                        variant="outline"
                    >
                        Volver
                    </Button>
                    {hasNew ? (
                        <Button
                            disabled={restore.isPending}
                            onClick={() => restore.mutate(source, { onSuccess: onClose })}
                            size="touch"
                            type="button"
                        >
                            {restore.isPending ? (
                                <Loader2 aria-hidden className="animate-spin" />
                            ) : null}
                            Agregar lo que falta
                        </Button>
                    ) : null}
                </div>
            </div>
        </SystemDialog>
    );
}

function restoreHint(result: BackupResult) {
    const counts = sections.map(([key]) => result[key]);
    if (counts.some((count) => count.new > 0)) {
        return "Se agrega lo que falta. Lo que ya tienes no cambia.";
    }
    return counts.some((count) => count.existing > 0)
        ? "Ya tienes todo lo que incluye este respaldo."
        : "Este respaldo está vacío.";
}

function countLabel(count: BackupCount, ending: "a" | "o") {
    if (count.new === 0 && count.existing === 0) {
        return `Ningun${ending}`;
    }
    const added = `${count.new} nuev${ending}${count.new === 1 ? "" : "s"}`;
    if (count.existing === 0) {
        return added;
    }
    return `${added} · ${count.existing} ya guardad${ending}${count.existing === 1 ? "" : "s"}`;
}

function formatDate(value: string) {
    return new Date(value).toLocaleDateString("es-MX", { dateStyle: "long" });
}
