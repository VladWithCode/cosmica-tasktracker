import { useCallback, useState } from "react";
import { CharacterCanvas } from "@/components/character/CharacterCanvas";
import type { CharacterScene } from "@/components/character/characterScene";
import { Field, fieldClass } from "@/components/system/Field";
import { FormError } from "@/components/system/FormError";
import { SubmitButton } from "@/components/system/SubmitButton";
import { SystemDialog } from "@/components/system/SystemDialog";
import { Input } from "@/components/ui/input";
import { formatFileSize, MAX_MODEL_BYTES, modelFileError } from "@/lib/characterModels";
import { accountName, useAssignModel } from "@/queries/characters";
import type { CharacterAccount } from "@/types/character";

interface AssignModelDialogProps {
    account: CharacterAccount | null;
    onClose: () => void;
}

export function AssignModelDialog({ account, onClose }: AssignModelDialogProps) {
    return (
        <SystemDialog
            description={account ? `Modelo 3D para ${accountName(account)}.` : ""}
            onOpenChange={(open) => (open ? undefined : onClose())}
            open={account !== null}
            title="Asignar modelo"
        >
            {account ? <AssignModelForm account={account} onClose={onClose} /> : null}
        </SystemDialog>
    );
}

function AssignModelForm({ account, onClose }: { account: CharacterAccount; onClose: () => void }) {
    const [file, setFile] = useState<File | null>(null);
    const [isShown, setIsShown] = useState(false);
    const assign = useAssignModel();
    const fileError = file ? modelFileError(file) : undefined;

    // A model that this screen cannot show would not show for the player either.
    const onScene = useCallback((scene: CharacterScene | null) => setIsShown(scene !== null), []);

    return (
        <form
            className="space-y-4"
            onSubmit={(event) => {
                event.preventDefault();
                if (file && isShown) {
                    assign.mutate({ account, file }, { onSuccess: onClose });
                }
            }}
        >
            <Field
                error={fileError}
                hint={`GLB de hasta ${formatFileSize(MAX_MODEL_BYTES)}, mirando al frente. Mientras más ligero, más rápido carga.`}
                label="Archivo del modelo"
            >
                {(control) => (
                    <Input
                        {...control}
                        accept=".glb,model/gltf-binary"
                        className={fieldClass}
                        disabled={assign.isPending}
                        onChange={(event) => {
                            assign.reset();
                            setFile(event.target.files?.[0] ?? null);
                        }}
                        type="file"
                    />
                )}
            </Field>
            {file && !fileError ? <ModelPreview file={file} onScene={onScene} /> : null}
            <FormError message={assign.error?.message} />
            <SubmitButton className="w-full" disabled={!isShown} pending={assign.isPending}>
                Asignar modelo
            </SubmitButton>
        </form>
    );
}

interface ModelPreviewProps {
    file: File;
    onScene: (scene: CharacterScene | null) => void;
}

function ModelPreview({ file, onScene }: ModelPreviewProps) {
    const readFile = useCallback(() => file.arrayBuffer(), [file]);

    return (
        <section
            aria-label="Vista previa"
            className="relative h-72 overflow-hidden rounded-sm border border-primary/25"
        >
            <CharacterCanvas
                error={
                    <p className="text-sm font-semibold text-destructive">
                        No se puede mostrar este modelo. Revisa que sea un GLB válido y sin compresión
                        Draco.
                    </p>
                }
                loadCharacter={readFile}
                onScene={onScene}
            />
        </section>
    );
}
