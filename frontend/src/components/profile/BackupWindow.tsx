import { useRef, useState, type ChangeEvent } from "react";
import { Download, Loader2, Upload } from "lucide-react";
import { SystemDialog } from "@/components/system/SystemDialog";
import { SystemWindow } from "@/components/system/SystemWindow";
import { Button } from "@/components/ui/button";
import { useDownloadBackup, usePreviewBackup, useRestoreBackup } from "@/queries/backup";
import type { BackupCount, BackupReport, BackupResult } from "@/types/backup";

const sections: Array<[key: keyof BackupResult, label: string]> = [
    ["schedules", "Habilidades"],
    ["tasks", "Misiones"],
    ["completions", "Misiones completadas"],
    ["notes", "Entradas de bitácora"],
];

interface ReviewedBackup {
    file: File;
    report: BackupReport;
}

export function BackupWindow() {
    const [reviewed, setReviewed] = useState<ReviewedBackup | null>(null);
    const fileInput = useRef<HTMLInputElement>(null);
    const download = useDownloadBackup();
    const preview = usePreviewBackup();

    const chooseFile = (event: ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        // Choosing the same file again must fire another change event.
        event.target.value = "";
        if (file) {
            preview.mutate(file, { onSuccess: (report) => setReviewed({ file, report }) });
        }
    };

    return (
        <SystemWindow
            glow="none"
            subtitle="Guarda o recupera tus rutinas, notas e historial"
            title="Respaldo"
        >
            <div className="space-y-4">
                <p className="text-sm text-foreground">
                    Tus estadísticas se calculan con el historial. El archivo no está cifrado: quien
                    lo abra podrá leer tus notas.
                </p>
                <div className="flex flex-wrap gap-2">
                    <Button
                        disabled={download.isPending}
                        onClick={() => download.mutate()}
                        size="touch"
                        type="button"
                    >
                        {download.isPending ? (
                            <Loader2 aria-hidden className="animate-spin" />
                        ) : (
                            <Download aria-hidden />
                        )}
                        Descargar respaldo
                    </Button>
                    <Button
                        disabled={preview.isPending}
                        onClick={() => fileInput.current?.click()}
                        size="touch"
                        type="button"
                        variant="outline"
                    >
                        {preview.isPending ? (
                            <Loader2 aria-hidden className="animate-spin" />
                        ) : (
                            <Upload aria-hidden />
                        )}
                        Restaurar respaldo
                    </Button>
                    <input
                        accept=".gz,.json,application/gzip,application/json"
                        aria-label="Archivo de respaldo"
                        className="hidden"
                        onChange={chooseFile}
                        ref={fileInput}
                        type="file"
                    />
                </div>
            </div>
            {reviewed ? (
                <RestoreDialog onClose={() => setReviewed(null)} reviewed={reviewed} />
            ) : null}
        </SystemWindow>
    );
}

function RestoreDialog({ reviewed, onClose }: { reviewed: ReviewedBackup; onClose: () => void }) {
    const restore = useRestoreBackup();
    const { file, report } = reviewed;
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
                    {sections.map(([key, label]) => (
                        <div className="flex items-baseline justify-between gap-3 py-2" key={key}>
                            <dt className="text-sm text-muted-foreground">{label}</dt>
                            <dd className="text-right text-sm font-semibold tabular-nums text-foreground">
                                {countLabel(report.result[key])}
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
                            onClick={() => restore.mutate(file, { onSuccess: onClose })}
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

function countLabel(count: BackupCount) {
    if (count.new === 0 && count.existing === 0) {
        return "Ninguna";
    }
    const added = `${count.new} ${count.new === 1 ? "nueva" : "nuevas"}`;
    if (count.existing === 0) {
        return added;
    }
    return `${added} · ${count.existing} ya ${count.existing === 1 ? "guardada" : "guardadas"}`;
}

function formatDate(value: string) {
    return new Date(value).toLocaleDateString("es-MX", { dateStyle: "long" });
}
