import { defineConfig } from "vitest/config"

import { fileURLToPath } from "node:url"

export default defineConfig({
  // The same "@/" alias as tsconfig.json, for tests that import components.
  resolve: { alias: { "@": fileURLToPath(new URL(".", import.meta.url)) } },
  // Stubs what jsdom lacks, for component tests; a no-op for the tests that run in Node.
  test: { setupFiles: ["./test/setup.ts"] },
})
