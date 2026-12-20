// The package's tests. Like the core's, they may run at background priority (`taskpolicy -b`), which throttles disk
// access: the speed record's tests write and read files, and Vitest's default 5 s can pass or fail by the machine's load.
import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    setupFiles: [path.resolve(import.meta.dirname, "test-support/orphan-watchdog.ts")],
    testTimeout: 20_000,
    hookTimeout: 20_000, // a before or after step (a large fixture's removal) gets the same room
    maxWorkers: 6, // one worker per core (31 here) starves at a load of 20 and more
  },
});
