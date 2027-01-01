/// <reference types="bun" />

// Resolve the JS compiler from this workspace, not from Bun's shared TSTyche store.
const child = Bun.spawn(["bun", "run", "tstyche", ...process.argv.slice(2)], {
  cwd: new URL("../", import.meta.url).pathname,
  env: {
    ...process.env,
    TSTYCHE_TYPESCRIPT_SPECIFIER: new URL(".", import.meta.resolve("typescript-js/package.json")).href
  },
  stdout: "inherit",
  stderr: "inherit"
})

process.exit(await child.exited)
