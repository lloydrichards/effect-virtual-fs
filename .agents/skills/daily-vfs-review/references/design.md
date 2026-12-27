# Daily VFS review

The Daily VFS review automation in Codex runs every day at 08:07 Europe/Zurich.
It reviews a fresh checkout of `main` and reports dependency updates and any draft PR in Codex.
Manage the schedule in Codex. GitHub Actions supports manual dispatch only.
Keep direct dependency updates visible and make one handwritten library improvement with a focused test per draft.

- **Measure** stable direct external dependencies in the Bun lockfile against npm's latest tags. Skip workspace
  packages, prereleases and aliases such as the pinned TypeScript compiler fixture. Run the repository's production
  Fallow check, limited to the source of workspaces classified as handwritten libraries.
- **Select** one dependency to highlight, prioritizing Effect, then its ecosystem, then other packages. Favor
  patches within each group. Rotate by Zurich weekday through the seven highest cognitive complexity functions
  of at most 100 lines. This limits the size of the initial investigation.
- **Act** with Codex and the daily skill. Verify the selected code against contracts and tests. Change one
  focused test and the selected source file. Leave dependency upgrades for separate review.
  Run focused tests and require `bun run validate` before a draft can be published.
- **Reassess** each day. Changes to pins, code and generated snapshots can invalidate earlier observations.
  Report missing measurements. Skip a stale base or a second open draft. Leave existing PR checks unchanged.
  Edit `.github/agent-memory/daily-vfs-review.md` to steer future reviews without granting comment triggers.

## Local replay

Run in a clean checkout after `bun install --frozen-lockfile`. The scan requires npm access.
The selection works offline. The Codex step uses your existing CLI login and can edit the checkout.

```sh
bun tools/checks/daily-review.mjs scan > /tmp/vfs-scan.json
bun tools/checks/daily-review.mjs select /tmp/vfs-choice.json < /tmp/vfs-scan.json > /tmp/vfs-review.md
codex exec --sandbox workspace-write --output-last-message /tmp/pr-body.md - < /tmp/vfs-review.md
```

When the agent makes a change, inspect and stage its files in that clean checkout. Verify the same limits as CI.

```sh
bun tools/checks/daily-review.mjs guard "$(jq -r .review.path /tmp/vfs-choice.json)"
bun run validate
```

## Optional manual GitHub run

The scheduled Codex review needs no GitHub Actions API key. To enable draft creation on manual dispatch,
set the Actions secret `OPENAI_API_KEY` and allow GitHub Actions to create pull requests.
The scan and selection run before agent authentication. Read the run summary even when no draft opens.
The workflow never approves, merges or publishes packages.
