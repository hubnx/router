// What only Node can say about the computer it runs on, and the model choices (choices.ts) that default to it. The main
// entry's choices take whether there is an Apple chip as an argument; here it is read from this computer once.
import { execFileSync } from "node:child_process";
import { firstLocalModel, localModelFor, localModelsFitting, type LocalModel } from "./choices.ts";

/**
 * This computer: an Apple-silicon Mac gets a tag's MLX build. The Intel copy run on an Apple chip (Rosetta) is still on
 * an Apple chip, and Ollama, native, uses its graphics: asked of macOS, not of this process (step 8's review, speed 6).
 */
export const isAppleSilicon = process.platform === "darwin" && (process.arch === "arm64" || appleChipUnderRosetta());

function appleChipUnderRosetta(): boolean {
  try {
    return execFileSync("/usr/sbin/sysctl", ["-in", "hw.optional.arm64"], { encoding: "utf8", timeout: 2_000 }).trim() === "1";
  } catch {
    return false;
  }
}

/** `localModelFor` for this computer's chip unless the caller says another. */
export const localModelForThisComputer = (memoryBytes: number, appleSilicon = isAppleSilicon): LocalModel => localModelFor(memoryBytes, appleSilicon);
/** `localModelsFitting` for this computer's chip unless the caller says another. */
export const localModelsFittingThisComputer = (memoryBytes: number, appleSilicon = isAppleSilicon): readonly LocalModel[] => localModelsFitting(memoryBytes, appleSilicon);
/** `firstLocalModel` for this computer's chip unless the caller says another. */
export const firstLocalModelForThisComputer = (memoryBytes: number, appleSilicon = isAppleSilicon): LocalModel => firstLocalModel(memoryBytes, appleSilicon);
