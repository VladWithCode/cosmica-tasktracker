import { useQuery } from "@tanstack/react-query";
import { CharacterStage } from "@/components/character/CharacterStage";
import { CharacterStats } from "@/components/character/CharacterStats";
import { getProfileOpts } from "@/queries/profile";

export function CharacterPage() {
    const { data: profile } = useQuery(getProfileOpts);

    return (
        <main className="mx-auto flex min-h-full max-w-6xl flex-col gap-6 px-4 pb-28 pt-6 sm:px-6 lg:grid lg:grid-cols-[minmax(0,1fr)_21rem] lg:content-start lg:items-start xl:grid-cols-[minmax(0,1fr)_26rem]">
            {/* On a phone held sideways it would cover the stats, so there it scrolls away. */}
            <CharacterStage className="relative top-0 z-10 h-[45dvh] min-h-72 shrink-0 [@media(min-height:32rem)]:sticky lg:top-6 lg:h-[calc(100dvh-12.5rem)] lg:max-h-[44rem]" />
            <CharacterStats name={profile?.fullname || profile?.username || "—"} />
        </main>
    );
}
