import { useState } from "react";
import { ChoiceGroup } from "@/components/system/Field";
import { SubmitButton } from "@/components/system/SubmitButton";
import { SystemDialog } from "@/components/system/SystemDialog";
import { accessLevelOptions } from "@/lib/sharing";
import { granteeName, useUpdateGrant } from "@/queries/sharing";
import type { SharingGrant } from "@/types/sharing";

export function GrantDialog({ grant, onClose }: { grant: SharingGrant | null; onClose: () => void }) {
    return (
        <SystemDialog
            description={`Lo que ${grant ? granteeName(grant) : "tu aliado"} puede hacer con tus misiones.`}
            onOpenChange={(open) => (open ? undefined : onClose())}
            open={grant !== null}
            title="Cambiar acceso"
        >
            {grant ? <GrantForm grant={grant} onClose={onClose} /> : null}
        </SystemDialog>
    );
}

function GrantForm({ grant, onClose }: { grant: SharingGrant; onClose: () => void }) {
    const [level, setLevel] = useState(grant.access_level);
    const update = useUpdateGrant();

    return (
        <form
            className="space-y-4"
            onSubmit={(event) => {
                event.preventDefault();
                update.mutate({ id: grant.id, level }, { onSuccess: onClose });
            }}
        >
            <ChoiceGroup
                className="grid-cols-1"
                label="Nivel de acceso"
                onChange={setLevel}
                options={accessLevelOptions}
                value={level}
            />
            <SubmitButton
                className="w-full"
                disabled={level === grant.access_level}
                pending={update.isPending}
            >
                Guardar acceso
            </SubmitButton>
        </form>
    );
}
