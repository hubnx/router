import { type LocalSpeeds, type SpeedSample } from "./local-speed.ts";
/**
 * Replaces a file whole, so a stop halfway leaves the old file or the new one. The package has none of its own: the host
 * says how (hubnx Agent's is `writeWhole`, core/src/storage).
 */
export type WriteWhole = (file: string, text: string) => Promise<void>;
/** What was measured here, read back checked: a damaged file reads as nothing measured yet. */
export declare function readLocalSpeeds(dataFolder: string): Promise<LocalSpeeds>;
/**
 * One reply's measure added, the last five kept. Read, added and written one at a time in this process: a
 * conversation's reply and a schedule's ending together had written over each other (speed 5).
 */
export declare function noteLocalSpeed(dataFolder: string, model: string, sample: SpeedSample, writeWhole: WriteWhole): Promise<void>;
