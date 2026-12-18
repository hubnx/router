// The speed record's file (local-speed-file.ts): each model's last five replies kept, written whole, and a damaged file
// read as nothing measured. What the record means is tested in local-speed.test.ts.
import { mkdtemp, readdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { noteLocalSpeed as noteSpeed, readLocalSpeeds } from "./local-speed-file.ts";
import type { SpeedSample } from "./local-speed.ts";

const folders: string[] = [];
const freshFolder = async () => {
  const folder = await mkdtemp(join(tmpdir(), "surehand-speed-"));
  folders.push(folder);
  return folder;
};
afterEach(async () => {
  await Promise.all(folders.splice(0).map((folder) => rm(folder, { recursive: true, force: true })));
});

// The host's writer, here a stand-in shaped like hubnx Agent's `writeWhole`: written beside the file under a name of
// its own, then renamed over it.
let writes = 0;
const writeWhole = async (file: string, text: string) => {
  const temporary = `${file}.${(writes += 1)}.tmp`;
  await writeFile(temporary, text);
  await rename(temporary, file);
};
const noteLocalSpeed = (folder: string, model: string, sample: SpeedSample) => noteSpeed(folder, model, sample, writeWhole);

describe("what's kept", () => {
  it("keeps each model's last five replies, each with where it sat", async () => {
    const folder = await freshFolder();
    for (const seconds of [90, 80, 70, 60, 50, 40]) await noteLocalSpeed(folder, "qwen3.5:9b", { seconds, tokensPerSecond: 3, place: "processor" });
    expect((await readLocalSpeeds(folder))["qwen3.5:9b"]!.samples.map((sample) => sample.seconds)).toEqual([80, 70, 60, 50, 40]);
  });

  it("speed 5: replies ending together are all kept, the file whole, nothing left beside it", async () => {
    const folder = await freshFolder();
    await Promise.all(Array.from({ length: 8 }, (_, index) => noteLocalSpeed(folder, index % 2 === 0 ? "qwen3.5:9b" : "qwen3.5:4b", { seconds: index + 1, tokensPerSecond: 12, place: "graphics_chip" })));
    const speeds = await readLocalSpeeds(folder);
    expect(speeds["qwen3.5:9b"]!.samples).toHaveLength(4);
    expect(speeds["qwen3.5:4b"]!.samples).toHaveLength(4);
    expect(JSON.parse(await readFile(join(folder, "local-speed.json"), "utf8"))).toBeTypeOf("object");
    expect((await readdir(folder)).filter((name) => name.endsWith(".tmp"))).toEqual([]);
  });

  it("reads a damaged file as nothing measured, and leaves out what isn't a measure", async () => {
    const folder = await freshFolder();
    await writeFile(join(folder, "local-speed.json"), "{not json");
    expect(await readLocalSpeeds(folder)).toEqual({});
    await writeFile(join(folder, "local-speed.json"), JSON.stringify({ a: { samples: [{ seconds: "fast", place: null }, { seconds: 12, tokensPerSecond: null, place: "elsewhere" }, { seconds: 12, tokensPerSecond: null, place: null }] }, b: "nonsense" }));
    expect(await readLocalSpeeds(folder)).toEqual({ a: { samples: [{ seconds: 12, tokensPerSecond: null, place: null }] } });
  });
});

