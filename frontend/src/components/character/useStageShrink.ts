import { useEffect, type RefObject } from "react";
import { SMALLEST_STAGE_SCALE } from "@/lib/character";

// Beside the stats there is no need to shrink, and on low screens the stage is not sticky.
const SHRINKING_LAYOUT = "(width < 64rem) and (height >= 32rem)";

/**
 * Shrinks the sticky stage into its upper right corner while the page scrolls. It gets smaller at
 * the pace that the stats move up, so they reach it only once it is at its smallest.
 * `onScale` must keep its identity between renders.
 */
export function useStageShrink(
    stageRef: RefObject<HTMLElement | null>,
    onScale: (scale: number) => void,
) {
    useEffect(() => {
        const layout = window.matchMedia(SHRINKING_LAYOUT);
        const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
        let scrollArea: Element | null = null;

        const update = () => {
            const stage = stageRef.current;
            if (!stage || !scrollArea) {
                return;
            }
            const scale = layout.matches ? scaleAt(stage, scrollArea.scrollTop) : 1;
            const isHalfway = scale > SMALLEST_STAGE_SCALE;
            const nextScale = reducedMotion.matches && isHalfway ? 1 : scale;
            stage.style.scale = String(nextScale);
            onScale(nextScale);
        };
        const onScroll = ({ target }: Event) => {
            if (target instanceof Element && target.contains(stageRef.current)) {
                scrollArea = target;
                update();
            }
        };

        // Scroll events do not bubble, but the window can capture them from the shell's scroll area.
        window.addEventListener("scroll", onScroll, { capture: true, passive: true });
        layout.addEventListener("change", update);
        return () => {
            window.removeEventListener("scroll", onScroll, { capture: true });
            layout.removeEventListener("change", update);
        };
    }, [stageRef, onScale]);
}

function scaleAt(stage: HTMLElement, scrollTop: number) {
    const gapAbove = stage.parentElement
        ? Number.parseFloat(getComputedStyle(stage.parentElement).paddingTop)
        : 0;
    const scrolledWhileStuck = Math.max(0, scrollTop - gapAbove);
    return Math.max(SMALLEST_STAGE_SCALE, 1 - scrolledWhileStuck / stage.offsetHeight);
}
