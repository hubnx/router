import type { LocalModel } from "./choices.ts";
import type { ModelProvider } from "./types.ts";
/**
 * Where the model sat when Ollama was asked after the call: wholly in a graphics chip's memory, partly (the rest on the
 * processor: about as slow), on the processor, or not said (unloaded already, Ollama not answering).
 */
export type Place = "graphics_chip" | "partly" | "processor";
/** One reply: its whole time, its output's words a second over that whole time, and where the model sat. */
export type SpeedSample = {
    readonly seconds: number;
    readonly tokensPerSecond: number | null;
    readonly place: Place | null;
};
export type ModelSpeed = {
    readonly samples: readonly SpeedSample[];
};
export type LocalSpeeds = Readonly<Record<string, ModelSpeed>>;
/** Quick enough not to be called slow, and to be offered a stronger AI unasked (decided 2026-11-18). */
export declare const quickTokensPerSecond = 10;
/** A reply this quick isn't slow to anyone, whatever its words a second (speed 4: "slow" of a 6-second reply). */
export declare const slowFromSeconds = 20;
/**
 * The local route's provider, timing each reply in a conversation or a schedule's run: a call that gives the AI tools.
 * Compaction and the handover give none, and aren't a reply anyone waits on (speed 11). The words a second are over the
 * call's whole time, reading the conversation included: on a graphics chip that reading is quick and the figure is the
 * model's speed; on a processor it's slow and the figure lower, so the measure errs towards calling it slow, never
 * towards offering more. Kept before the turn hears it's done, so the offer under that reply reads it.
 */
export declare function withLocalSpeed(inner: ModelProvider, onMeasured: (model: string, seconds: number, tokensPerSecond: number | null) => Promise<void>, now?: () => number): ModelProvider;
/** What was kept, read back checked: anything that isn't a record of measures reads as nothing measured yet. */
export declare function parseLocalSpeeds(saved: unknown): LocalSpeeds;
/** One reply's measure added, the last five kept. */
export declare function withSpeedSample(speeds: LocalSpeeds, model: string, sample: SpeedSample): LocalSpeeds;
export type Measured = {
    readonly replySeconds: number;
    readonly tokensPerSecond: number | null;
    readonly place: Place | null;
    readonly replies: number;
};
/**
 * A model's speed here: where it sat last, and the medians of its replies that sat there (four on the graphics chip
 * then one on the processor reads as the processor's, never a mix: speed 3d). On a computer known to have no graphics
 * chip the AI can use, a reply whose place wasn't said was on the processor (speed 3e). Null when it hasn't run here.
 */
export declare function measured(speeds: LocalSpeeds, model: string, withoutGraphicsChip: boolean): Measured | null;
/**
 * About how long a reply from this tier takes here, when it's slow; null when it isn't, or when nothing measured says
 * (decided 2026-11-18: never a speed not measured). A tier not yet run here is judged from the tier in use only, never
 * an older run of another (speed 3b, 3c):
 * - in use on the processor (wholly or partly), or slow: its time scaled by the tiers' processor times (this computer's
 *   9B took 129 s where the Xeon's took 86: every tier about 1.5 times the Xeon's);
 * - in use quickly, wholly on an Apple chip, whose memory the bigger tier shares: its words a second scaled by the
 *   tiers' sizes, slow when that falls under 10 (speed 1c). Off Apple chips a bigger tier may not fit the graphics
 *   chip's own memory, which Ollama doesn't say: nothing until it's run;
 * - nothing in use measured: an Intel Mac's tiers take the processor times; elsewhere nothing is said.
 */
export declare function slowReplySeconds(tier: LocalModel, tiers: readonly LocalModel[], speeds: LocalSpeeds, computer: {
    readonly inUse: string | null;
    readonly withoutGraphicsChip: boolean;
    readonly appleSilicon: boolean;
}): number | null;
/**
 * About how long a reply from an AI whose runner doesn't say where it sits takes here (LM Studio's), when it's slow:
 * from its own replies only, slow at 20 seconds or more under 10 words a second (roadmap › Now and next 6). Null when
 * it isn't slow, or hasn't run here: nothing is said from another AI's speed.
 */
export declare function slowReplySecondsUnplaced(speeds: LocalSpeeds, model: string): number | null;
/**
 * The stronger AI is offered unasked only where it will answer quickly too (speed 1): on an Apple chip, whose memory
 * the graphics chip shares, so a model that fits the memory fits the chip; the one in use wholly there, over three
 * replies or more; and its words a second, scaled down by the stronger one's size, still 10 or more.
 */
export declare function strongerQuickHere(speeds: LocalSpeeds, inUse: LocalModel, stronger: LocalModel, appleSilicon: boolean): boolean;
/** A Mac without an Apple chip: Ollama uses no graphics chip there, so the AI runs on the processor. */
export declare function knownWithoutGraphicsChip(platform: string, appleSilicon: boolean): boolean;
