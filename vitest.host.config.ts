import platform from "@effect/platform-node-shared/package.json" with { type: "json" }
import process from "node:process"
import { fileURLToPath } from "node:url"
import { defineConfig } from "vitest/config"

process.stdout.write(
  `FileSystem host: platform-node-shared ${platform.version}, Node ${process.version}, ${process.platform}/${process.arch}\n`
)

// Run both providers in a real Node process, separately from the Bun workspace suite.
export default defineConfig({
  test: {
    root: fileURLToPath(new URL("./packages/memory/", import.meta.url)),
    include: ["compatibility/host/HostFileSystem.test.ts", "test/MemoryFileSystem.test.ts"]
  }
})
