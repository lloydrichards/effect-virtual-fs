# Virtual build consumer

Private acceptance consumer importing built `@effect-vfs/core` exports. Vite and its toolchain run on the host;
module source comes through the core caller's public byte/path APIs. No source tree is staged on disk.

From the repository root:

```sh
bun run build
bun run --filter @repo/virtual-build demo
bun run --filter @repo/virtual-build test
bun run --filter @repo/virtual-build measure
# Run in a fresh Node process to include the verified process peak RSS metric:
node apps/virtual-build/src/measure.ts
```

The plugin supports explicit JavaScript paths, relative imports, and packages directly under virtual `/node_modules`
with `type: "module"` and a single string `exports: "./file.js"`. It rejects unsupported bare specifiers and missing
virtual files without a host fallback. This is a bounded package demonstration, not Node resolution: extension
inference, conditional exports, CommonJS, package subpaths, installation, HMR, and filesystem watch mode are absent.
Rebuild means a fresh Vite build after mutation. The build returns its chunk in memory with `write: false`.

The tests evaluate both build outputs (42 then 43), remove dependencies to prove failures, and evaluate a package
available only in the volume. A separate test stores one encoded snapshot in a temporary host directory, restores
it, and builds again. The temporary directory contains only the snapshot and is removed by scope cleanup.

Vite library entries are normally normalized into host paths. The plugin uses explicit `rolldownOptions.input`
to retain the virtual entry, then `resolveId` and `load` for virtual module identity and bytes. References:
[Vite plugin API](https://vite.dev/guide/api-plugin), [JavaScript API](https://vite.dev/guide/api-javascript).

`measure` is an external benchmark, not a build source fallback. It streams the installed Effect, Vite, and
Rolldown directories through `TreeTransfer.fromFileSystem`. The fixture reader omits the name `node_modules` from each
host directory listing before traversal. The first retained name of a hard-linked file therefore carries its contents,
even when an excluded name sorts first. The reader skips symbolic links and nonregular entries and keeps host modes and times. It then builds the volume with `TreeTransfer.toVolume` and
measures capture, encoding, bounded decoding, and restoration. It records installed package
versions, file/entry counts, payload and encoded sizes, and milliseconds for preparation and each phase. Sorted names
make traversal reproducible for the same installed package contents. Run a frozen install and build first; package
versions and file counts identify the selected workload, which is not a complete transitive project graph.

Under Node, `memory.peakRssBytes` is the process lifetime maximum resident set size through restoration, including
runtime startup, imports, host fixture preparation and all measured phases. The
[Node resource-usage API](https://nodejs.org/docs/latest-v24.x/api/process.html#processresourceusage) reports `maxRSS`
in KiB; the script multiplies it by 1024 to report bytes. The two current-RSS observations are also bytes, not peaks.
The script does not force garbage collection or isolate phases, and fixture inputs and pipeline values can coexist.
This measures the whole benchmark process, not core-only memory, exact JavaScript heap allocation, per-phase peaks,
or a portable memory guarantee. Peak RSS is `null` under Bun because that runtime's metric has not been verified here;
use the direct Node command above for peak-memory evidence. Runtime and platform are recorded with each result.

## Benchmark package-tree pruning

From the repository root, run `bun apps/virtual-build/benchmarks/pruning.ts` after installing dependencies and building the workspace.
The benchmark warms host reads, compares complete transfer entries including timestamps and bytes, then alternates the two
readers across eight pairs. Each sample measures collecting the tree once. Fixture creation, filesystem call counting,
and output comparisons run outside the timer.

| Linux x64, Bun 1.4.4                                          | Filter after traversal, median ms | Prune before traversal, median ms | File opens, before / after | Directory listings, before / after |
| ------------------------------------------------------------- | --------------------------------: | --------------------------------: | -------------------------: | ---------------------------------: |
| Installed Effect 4.2.1, Vite 8.3.7 and Rolldown 1.3.1         |                            501.48 |                            479.15 |              4,802 / 4,802 |                          196 / 196 |
| 128 retained files plus 1,024 files under nested dependencies |                            106.82 |                             11.83 |                1,152 / 128 |                           154 / 18 |
| Same 128 retained files without nested dependencies           |                             12.79 |                             12.10 |                  128 / 128 |                            18 / 18 |

The generated files contain 4 KiB each. The installed packages had no nested dependency directories. Their timing samples
overlapped, as did the control samples. The nested fixture avoided reading 4 MiB of discarded content.
