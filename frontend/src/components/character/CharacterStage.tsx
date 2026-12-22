import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import type { CharacterScene } from "@/components/character/characterScene";
import characterUrl from "@/components/character/chibi.glb?url";
import roomUrl from "@/components/character/room.glb?url";
import { SMALLEST_STAGE_SCALE, useStageShrink } from "@/components/character/useStageShrink";
import { cn } from "@/lib/utils";

type StageStatus = "loading" | "ready" | "error";

/** The 3D character. three.js and the models are downloaded only after this mounts. */
export function CharacterStage({ className }: { className?: string }) {
    const stageRef = useRef<HTMLElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const sceneRef = useRef<CharacterScene | null>(null);
    const scaleRef = useRef(1);
    const [status, setStatus] = useState<StageStatus>("loading");

    const onScale = useCallback((scale: number) => {
        scaleRef.current = scale;
        sceneRef.current?.setStageScale(scale);
    }, []);
    useStageShrink(stageRef, onScale);

    useEffect(() => {
        const container = containerRef.current;
        if (!container) {
            return;
        }
        const abort = new AbortController();
        setStatus("loading");
        loadScene(container, abort.signal)
            .then((scene) => {
                if (abort.signal.aborted) {
                    scene.dispose();
                    return;
                }
                sceneRef.current = scene;
                scene.setStageScale(scaleRef.current);
                setStatus("ready");
            })
            .catch((error: unknown) => {
                if (!abort.signal.aborted) {
                    console.error("Could not show the 3D character", error);
                    setStatus("error");
                }
            });

        return () => {
            abort.abort();
            sceneRef.current?.dispose();
            sceneRef.current = null;
        };
    }, []);

    return (
        <section aria-label="Tu personaje" className={cn("origin-top-right", className)} ref={stageRef}>
            <div
                aria-hidden={status !== "ready"}
                aria-label="Personaje de estilo anime con cabello azul largo y abrigo negro, en un estudio con escritorio, micrófono y guitarra"
                className={cn(
                    "absolute inset-0 cursor-grab transition-opacity duration-200 active:cursor-grabbing",
                    status !== "ready" && "opacity-0",
                )}
                ref={containerRef}
                role="img"
            />
            {status === "loading" ? (
                <p
                    className="absolute inset-0 flex animate-pulse items-center justify-center p-4 text-center text-sm text-muted-foreground"
                    role="status"
                >
                    Invocando a tu personaje…
                </p>
            ) : null}
            {status === "error" ? <StageError /> : null}
        </section>
    );
}

function StageError() {
    return (
        <div
            className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-4 text-center"
            role="alert"
        >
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
        </div>
    );
}

async function loadScene(container: HTMLElement, signal: AbortSignal) {
    const [{ createCharacterScene }, character, room] = await Promise.all([
        import("@/components/character/characterScene"),
        fetchModel(characterUrl, signal),
        fetchModel(roomUrl, signal),
    ]);
    signal.throwIfAborted();
    const animate = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    return createCharacterScene(container, {
        animate,
        character,
        room,
        smallestScale: SMALLEST_STAGE_SCALE,
    });
}

async function fetchModel(url: string, signal: AbortSignal) {
    const response = await fetch(url, { signal });
    if (!response.ok) {
        throw new Error(`${url} answered ${response.status}`);
    }
    return response.arrayBuffer();
}
