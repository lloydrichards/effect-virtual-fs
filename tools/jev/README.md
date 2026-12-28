# JEV advisory review

Use JEV for a second look at changed TypeScript under apps and packages. Reviewers decide whether each finding
applies. Normal validation runs the type checker and offline tests with a fake HTTP client.

```sh
bun run check:jev
bun run lint:jev --base origin/main
bun run lint:jev --file packages/core/src/VfsError.ts
bun run lint:jev --calibrate
bun run lint:jev --benchmark 9
```

These commands preview locally without a key. A plain preview compares tracked changes with HEAD. Supply the immediate
parent for stacked changes or repeat `--file` for up to ten named files including new files. Test files receive the
test question. File questions see the whole file. Function questions target changed functions. The selector excludes
the preview snapshot, declaration files, compile-only API fixture, compatibility and typetest directories and generated
output. Files over 64,000 characters or 400 questions appear as deferred and make the result incomplete.

**Adding `--send` makes paid requests.** Each request sends the complete numbered file, including comments, its
repository-relative path and the applicable questions to OpenAI. Inspect the selection and contents before authorizing
a live review. Keep secrets out of source and provide OPENAI_API_KEY through the environment only for the live command.
Manual reviews make fresh requests. A committed review uses `--base <sha> --head <sha> --json` and requires that
exact preview manifest through `--approved` when sending. Each preview lists the selected rule IDs and their file
or function scopes. The manifest binds those selections to each file path and Git blob. Preview again if they change.

Use `--send --json` only for authorized live reviews. Inspect unanswered questions, failures, deferred files and
unpriced requests. Usage estimates use the rates recorded in Usage.ts and can differ from actual charges.
The CLI exits nonzero on incomplete reviews, calibration mismatches and selected Effect findings.
Calibration and benchmark modes send synthetic examples only. Batch 9 checks rejected mutations and byte-path
identity. The paired labels stay local. Human review of actual findings and missed issues informs prompt changes.
