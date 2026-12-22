import { useEffect, useRef, useState, type ReactNode } from "react";
import type { CharacterScene } from "@/components/character/characterScene";
import roomUrl from "@/components/character/room.glb?url";
import { fetchModel } from "@/lib/characterModels";
import { cn } from "@/lib/utils";

type CanvasStatus = "loading" | "ready" | "error";

interface CharacterCanvasProps {
    /** Gets the GLB of the character. A new function loads the scene again. */
    loadCharacter: (signal: AbortSignal) => Promise<ArrayBuffer>;
    /** Receives the scene once it is on screen, and null when it goes away. Must be stable. */
    onScene: (scene: CharacterScene | null) => void;
    error: ReactNode;
}

/** The character in its room. three.js and the models are downloaded only after this mounts. */
export function CharacterCanvas({ loadCharacter, onScene, error }: CharacterCanvasProps) {
    const containerRef = useRef<HTMLDivElement>(null);
    const [status, setStatus] = useState<CanvasStatus>("loading");

    useEffect(() => {
        const container = containerRef.current;
        if (!container) {
            return;
        }
        const abort = new AbortController();
        let scene: CharacterScene | undefined;
        setStatus("loading");
        loadScene(container, loadCharacter, abort.signal)
            .then((loaded) => {
                if (abort.signal.aborted) {
                    loaded.dispose();
                    return;
                }
                scene = loaded;
                onScene(loaded);
                setStatus("ready");
            })
            .catch((reason: unknown) => {
                if (!abort.signal.aborted) {
                    console.error("Could not show the 3D character", reason);
                    setStatus("error");
                }
            });

        return () => {
            abort.abort();
            scene?.dispose();
            onScene(null);
        };
    }, [loadCharacter, onScene]);

    return (
        <>
            <div
                aria-hidden={status !== "ready"}
                aria-label="Personaje de estilo anime en un estudio con escritorio, micrófono y guitarra"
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
                    Invocando al personaje…
                </p>
            ) : null}
            {status === "error" ? (
                <div
                    className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-4 text-center"
                    role="alert"
                >
                    {error}
                </div>
            ) : null}
        </>
    );
}

async function loadScene(
    container: HTMLElement,
    loadCharacter: CharacterCanvasProps["loadCharacter"],
    signal: AbortSignal,
) {
    const [{ createCharacterScene }, character, room] = await Promise.all([
        import("@/components/character/characterScene"),
        loadCharacter(signal),
        fetchModel(roomUrl, signal),
    ]);
    signal.throwIfAborted();
    const animate = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    return createCharacterScene(container, { animate, character, room });
}
