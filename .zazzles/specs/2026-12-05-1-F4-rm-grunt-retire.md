# F4 — Remove grunt-retire (removal, dev)

| Field | Value |
| --- | --- |
| Run / item | 2026-12-05-1 / F4, kind `removal`, dev |
| Playbook | `playbooks/no-upgrade-replacement.md` |
| Base / branch | F1 reviewed head / `zazzles/2026-12-05-1-F4-rm-grunt-retire` (stacked: alone it clears 0, grunt-if also pulls request) |
| Evidence | INV-F.md §4 F4, previews ch-F4, iso-F4 |
| State | draft |

## Committer decision

AskUserQuestion #2: delete the `grunt retire` task in its own reviewed PR, explaining loss and restore. R1 (grunt-retire 1.0.4)
stays an independent smaller draft; F4 supersedes it if it lands. The PR body says so.

## Change

- Command: `npm uninstall grunt-retire` on the F1 head.
- `Gruntfile.js`: remove the `retire:` config block and `grunt.loadNpmTasks("grunt-retire")`. Nothing else.
- Allowed files: tracked spec, package.json, package-lock.json, Gruntfile.js.

## What is lost and how to restore

`grunt retire` (manual; not in CI, scripts or default tasks) scanned JS for known-vulnerable libraries using retire.js and needs
network. Replacement: `npx retire` or `npm audit` on demand. Restore: revert the commit.

## Expected audit delta

7 dev paths cleared (request, request/qs, form-data, hawk, hoek, tough-cookie, tunnel-agent per the chained preview). Exact
numbers from the review preview on the F1 head.

## Item checks

WT1 fast checks; `grunt --help` equals F1 head minus `retire`; `npm test` and `grunt jshint` transcripts equal F1 head; jshint clean.

## Shared rules

- `verify-contract.md` applies in full. Lock generated in an isolated leaf from the base's two files (host npm 12.2.0,
  `--package-lock-only --ignore-scripts --no-audit --cache ./npm-cache`). Where overrides are set: edit `overrides` in the
  leaf's package.json FIRST, then run the commands (INV-F §4: npm 12 leaves stale nested copies otherwise).
- Expected lock SHA-256: filled in from the spec review's own base preview (`Review corrections`). The implementer's digest must
  equal it; drift rule per verify-contract.
- Gruntfile.js:156 forces `grunt.option("force", true)`: compare grunt transcripts against a before-capture on the base, never
  exit codes alone.
- Never hand-merge a lockfile. If the base moves, rebase, re-preview, and get the new digest reviewed.
- C4 on: a new advisory ID; a version difference from the reviewed preview; a new failure vs the base transcript; any file
  outside the allowed list.

## Review corrections (F4-SR1, adopted verbatim)

Every should-fix and note correction in `items/F4/spec-review-01.md` is adopted in the reviewer's exact wording and is part of this spec. Where it conflicts with the text above, the review wording wins. That includes the expected lock digest, the expected audit delta, the exact Gruntfile edit and file SHA, the transcript-capture method and the zero-match `git grep` check.
- Base: the F1 head, whose lock must be `cdad33ae…`. Expected lock SHA-256 `e91c08ecfb8eef98c3468ee64260d9242470a0e1482a3fff1ca79f1772267ebf`. The file gate is `git diff --name-only <F1 head>..HEAD`.
- Expected: 15 dev paths cleared, including `retire/node_modules/underscore`, so F4 supersedes R1 (PR #11). What is lost: `grunt retire` scanned only the npm dependency tree (`packageOnly: true`) against a remotely fetched repository. It scanned no JS files.

## Decisions

| Checkpoint | Decision | Decided by | Time |
| --- | --- | --- | --- |
| C3 | Greenlit after adopting the review-01 corrections verbatim (no blocking findings) | Lead (delegated) | 2026-12-06T01:33Z |
