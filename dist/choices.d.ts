import type { ModelRoute } from "./routes.ts";
/** Which AI from the company (docs/decisions/v1-step2.md › 2d), in plain words. */
export type ModelTier = "best" | "balanced" | "lowest_cost";
export type TierChoice = {
    readonly tier: ModelTier;
    readonly model: string;
    readonly name: string;
};
export type KeyedChoice = {
    readonly route: ModelRoute;
    readonly company: string;
    readonly keyPage: string;
    readonly tiers: readonly TierChoice[];
};
/** The ChatGPT plan's model when the account's own list can't be read (the docs' example). */
export declare const planModel = "gpt-6.1-sol";
/** The two most people already have a key for, first; the rest under "More". */
export declare const keyedChoices: readonly KeyedChoice[];
/** A key starts on Balanced (the person's money, under the cap), or the cheaper one where a company sells two. */
export declare function startingTier(choice: KeyedChoice): TierChoice;
/** Schedules and background work start on the company's lowest-cost model (v1-step2.md › 2d, after Nod 0.8). */
export declare function lowestCostModel(route: ModelRoute): string | null;
export type LocalModel = {
    /** Ollama's tag for this computer: Apple silicon pulls a tag's MLX build (Ollama 0.40), its own size. */
    readonly model: string;
    /** As the person reads it, in small text under the plain words: "Qwen 3.5 (9B)". */
    readonly name: string;
    /** "Light", "Balanced", "Strong": how much it can take on. */
    readonly fit: "light" | "balanced" | "strong";
    readonly downloadGb: number;
    /** The least memory it runs well in. */
    readonly needsMemoryGb: number;
    /** The context hubnx Agent sets for it (ollama.ts): Ollama's own default is 4K below 24 GB of video memory, too
     *  short for an agent's instructions and tools; Ollama's docs ask 64K for agents. */
    readonly contextTokens: number;
    /** Seconds a reply takes on a processor alone, from the app's own turn on a 16-core Intel Xeon W-3245 (2026-11-17/18):
     *  what "Slow on this computer" says before this computer has measured its own (local-speed.ts). */
    readonly cpuReplySeconds: number;
};
/** The strongest model this computer's memory runs well, or the lightest when even that's tight. */
export declare function localModelFor(memoryBytes: number, appleSilicon: boolean): LocalModel;
/** Every tier this computer's memory runs well, lightest first, for Settings' choice (v1-step2.md › 2d). */
export declare function localModelsFitting(memoryBytes: number, appleSilicon: boolean): readonly LocalModel[];
/**
 * The model the first run starts on: the quickest good tier, never a long download before the first reply (v1-step2.md ›
 * Review of 2b, 4): the light one on 8 GB, the balanced one everywhere above. A stronger tier that fits is
 * offered later, downloaded while this one works (`localModelFor`).
 */
export declare function firstLocalModel(memoryBytes: number, appleSilicon: boolean): LocalModel;
/** The context to set for a model: its tier's, or 32K for one hubnx Agent doesn't offer (the headless command's). */
export declare function contextTokensFor(model: string): number;
/** Minutes a download takes at about 50 Mbit/s, said as an honest estimate, never a promise. */
export declare function downloadMinutes(gigabytes: number): number;
