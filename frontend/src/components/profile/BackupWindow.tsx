import { useRef, useState, type ChangeEvent } from "react";
import { Download, Loader2, Upload } from "lucide-react";
import { DriveSection } from "@/components/profile/DriveSection";
import { RestoreDialog, type ReviewedBackup } from "@/components/profile/RestoreDialog";
import { FormSection } from "@/components/system/Field";
import { SystemWindow } from "@/components/system/SystemWindow";
import { Button } from "@/components/ui/button";
import { useDownloadBackup, usePreviewBackup } from "@/queries/backup";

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
            preview.mutate(file, {
                onSuccess: (report) => setReviewed({ source: file, report }),
            });
        }
    };

    return (
        <SystemWindow
            glow="none"
            subtitle="Guarda o recupera tus rutinas, notas, compras e historial"
            title="Respaldo"
        >
            <div className="space-y-4">
                <p className="text-sm text-foreground">
                    Tus estadísticas se calculan con el historial. Los respaldos no están cifrados:
                    quien los abra podrá leer tus notas y compras.
                </p>
                <DriveSection onReview={setReviewed} />
                <FormSection title="Archivo">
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
                </FormSection>
            </div>
            {reviewed ? (
                <RestoreDialog onClose={() => setReviewed(null)} reviewed={reviewed} />
            ) : null}
        </SystemWindow>
    );
}
