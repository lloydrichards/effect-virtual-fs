// The server subprocess owns the native compiler worker. Observe its actual exit
// without making the workbench report test-only lifecycle events.
process.on("worker", (worker) => {
  worker.once("exit", () => process.send?.("worker-exit"))
})
