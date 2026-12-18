// The speed record's file in the data folder (local-speed.ts holds what's in it and what it means).
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { parseLocalSpeeds, withSpeedSample, type LocalSpeeds, type SpeedSample } from "./local-speed.ts";

/**
 * Replaces a file whole, so a stop halfway leaves the old file or the new one. The package has none of its own: the host
 * says how (hubnx Agent's is `writeWhole`, core/src/storage).
 */
export type WriteWhole = (file: string, text: string) => Promise<void>;

const fileOf = (dataFolder: string) => join(dataFolder, "local-speed.json");

/** What was measured here, read back checked: a damaged file reads as nothing measured yet. */
export async function readLocalSpeeds(dataFolder: string): Promise<LocalSpeeds> {
  let saved: unknown;
  try {
    saved = JSON.parse(await readFile(fileOf(dataFolder), "utf8"));
  } catch {
    return {};
  }
  return parseLocalSpeeds(saved);
}

const noting = new Map<string, Promise<void>>();

/**
 * One reply's measure added, the last five kept. Read, added and written one at a time in this process: a
 * conversation's reply and a schedule's ending together had written over each other (speed 5).
 */
export function noteLocalSpeed(dataFolder: string, model: string, sample: SpeedSample, writeWhole: WriteWhole): Promise<void> {
  const note = (noting.get(dataFolder) ?? Promise.resolve()).then(async () => {
    const speeds = await readLocalSpeeds(dataFolder);
    await writeWhole(fileOf(dataFolder), `${JSON.stringify(withSpeedSample(speeds, model, sample))}\n`);
  });
  noting.set(dataFolder, note.catch(() => undefined));
  return note;
}
