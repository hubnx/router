// The package's tests. Like the core's, they may run at background priority (`taskpolicy -b`), which throttles disk
// access: the speed record's tests write and read files, and Vitest's default 5 s can pass or fail by the machine's load.
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: { testTimeout: 20_000 },
});
