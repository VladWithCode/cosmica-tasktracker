import { useCallback, useRef } from "react";
import { CharacterCanvas } from "@/components/character/CharacterCanvas";
import type { CharacterScene } from "@/components/character/characterScene";
import defaultCharacterUrl from "@/components/character/chibi.glb?url";
import { useStageShrink } from "@/components/character/useStageShrink";
import { Button } from "@/components/ui/button";
import { fetchAssignedModel, fetchModel } from "@/lib/characterModels";
import { cn } from "@/lib/utils";

/** The player's own character. It shrinks into the upper right corner while the page scrolls. */
export function CharacterStage({ className }: { className?: string }) {
    const stageRef = useRef<HTMLElement>(null);
    const sceneRef = useRef<CharacterScene | null>(null);
    const scaleRef = useRef(1);

    const onScale = useCallback((scale: number) => {
        scaleRef.current = scale;
        sceneRef.current?.setStageScale(scale);
    }, []);
    useStageShrink(stageRef, onScale);

    const onScene = useCallback((scene: CharacterScene | null) => {
        sceneRef.current = scene;
        scene?.setStageScale(scaleRef.current);
    }, []);

    return (
        <section aria-label="Tu personaje" className={cn("origin-top-right", className)} ref={stageRef}>
            <CharacterCanvas error={<StageError />} loadCharacter={loadOwnCharacter} onScene={onScene} />
        </section>
    );
}

async function loadOwnCharacter(signal: AbortSignal) {
    return (await fetchAssignedModel(signal)) ?? fetchModel(defaultCharacterUrl, signal);
}

function StageError() {
    return (
        <>
            <div>
                <p className="font-semibold text-foreground">No se pudo mostrar tu personaje.</p>
                <p className="mt-1 text-sm text-muted-foreground">
                    Revisa tu conexión. Si sigue igual, puede que este navegador no admita 3D.
                </p>
            </div>
            {/* A new release renames the 3D files, so only a full reload can find them again. */}
            <Button
                onClick={() => window.location.reload()}
                size="touch"
                type="button"
                variant="outline"
            >
                Recargar
            </Button>
        </>
    );
}
