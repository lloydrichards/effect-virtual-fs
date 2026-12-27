# Draft body or no-change report

Write for PR reviewers. Omit local staging details. Use at most 200 words. Begin with the observable behavior covered or the reason for skipping.

- **Evidence** — Cite the selected source, contract and test. Explain the gap and what a regression would look like.
- **Change** — Describe the bounded change and remaining risk. On a skip leave the tree untouched.
- **Checks** — List commands actually run and their results. The workflow records full validation separately.
- **Dependency watch** — Summarize checked, outdated and unavailable counts. Give the highlighted package, locked
  and available versions and one consideration for the next upgrade. Do not infer compatibility from a version.
