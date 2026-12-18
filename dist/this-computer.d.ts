import { type LocalModel } from "./choices.ts";
/**
 * This computer: an Apple-silicon Mac gets a tag's MLX build. The Intel copy run on an Apple chip (Rosetta) is still on
 * an Apple chip, and Ollama, native, uses its graphics: asked of macOS, not of this process (step 8's review, speed 6).
 */
export declare const isAppleSilicon: boolean;
/** `localModelFor` for this computer's chip unless the caller says another. */
export declare const localModelForThisComputer: (memoryBytes: number, appleSilicon?: boolean) => LocalModel;
/** `localModelsFitting` for this computer's chip unless the caller says another. */
export declare const localModelsFittingThisComputer: (memoryBytes: number, appleSilicon?: boolean) => readonly LocalModel[];
/** `firstLocalModel` for this computer's chip unless the caller says another. */
export declare const firstLocalModelForThisComputer: (memoryBytes: number, appleSilicon?: boolean) => LocalModel;
