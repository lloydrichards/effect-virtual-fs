import { playwright } from "@vitest/browser-playwright"
import { defineConfig } from "vitest/config"
import {
  playground,
  playgroundRecovery,
  staticPages,
  workerStartupFailure,
  workshop,
  workshopImageFailure,
  workshopRetile,
  workshopTimeout
} from "./test/browser/commands.ts"

export default defineConfig({
  optimizeDeps: { entries: ["test/browser/*.browser.test.ts", "app/lib/playground/workspace.worker.ts"] },
  test: {
    include: ["test/browser/*.browser.test.ts"],
    globalSetup: ["./test/browser/preview.ts"],
    attachmentsDir: ".cache/browser-test-attachments",
    testTimeout: 60_000,
    browser: {
      enabled: true,
      headless: true,
      provider: playwright(),
      instances: [{ browser: "chromium" }, {
        browser: "webkit",
        include: ["test/browser/WorkspaceWorker.browser.test.ts"]
      }],
      commands: {
        staticPages,
        workerStartupFailure,
        playground,
        playgroundRecovery,
        workshop,
        workshopImageFailure,
        workshopRetile,
        workshopTimeout
      }
    }
  }
})
