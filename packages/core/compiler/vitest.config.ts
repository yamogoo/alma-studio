import { defineConfig } from 'vitest/config'

export default defineConfig({
  // Current project fixtures may resolve all appearances and generate a full registry.
  test: { maxWorkers: 2, testTimeout: 60_000 },
})
