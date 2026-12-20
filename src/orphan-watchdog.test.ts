// Confirms the orphan-watchdog setup file ran in this test worker's process so a worker left behind when Vitest dies
// stops itself instead of pinning the CPU.
import { describe, expect, it } from "vitest";

describe("the orphan watchdog", () => {
  it("runs in the test worker process", () => {
    expect(process.env.HUBNX_ORPHAN_WATCHDOG).toBe(String(process.pid));
  });
});
