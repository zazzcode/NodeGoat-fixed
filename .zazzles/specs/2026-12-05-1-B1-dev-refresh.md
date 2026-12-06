# B1 — Refresh development tooling copies (in range)

| Field | Value |
| --- | --- |
| Run / item | 2026-12-05-1 / B1, kind `upgrade`, Tier 1, in-range dev batch |
| Playbook | `playbooks/tier-1-minor-bump.md`; shared `verify-contract.md` |
| Base / branch | `414cfd6` / `zazzles/2026-12-05-1-B1-dev-refresh` (independent) |
| Evidence | investigations/INV-B.md, investigations/INV-B-evidence/previews/b1/ |
| State | greenlit |

## Change

Command (isolated leaf, flags per verify-contract): `npm update ajv ansi-regex debug dot-prop undefsafe hosted-git-info async`.
Expected lock SHA-256 `aaa8673d0e48b8d61c83829a194ef55466c6af601f792627029a1cea99f51a12`. Allowed files: tracked spec, package-lock.json.
Predicted delta: Per INV-B b1: 11 dev paths; collateral fast-deep-equal major (transitive, in its parent's range), nested lodash 4.18.1 under grunt-retire, the 47-entry merge.

## Expected audit delta

11 dev paths cleared (merges excluded). No new advisory IDs.

## Item checks

WT1 fast checks; `./node_modules/.bin/jshint .`; `npm test`; the W00 config-smoke and spawn-smoke (cross-env).

## Halt

Base lock SHA-256 must be `b9ed49893a9d3bcf6fe567cd38fe8168850591e0018f19d3bb0d1f80a4c2eecc` (414cfd6); a different base needs a new preview and review. If another lock-changing item lands on the base first: stop, rebase, re-run the preview, get the new digest reviewed. Never hand-merge a lockfile. C4 on any new failure vs W00/WT1 baseline, new advisory ID, version difference from the preview, or need for an app change.

## Notes

Batch rationale: Tier 1 dev refreshes sharing the lint/test verification path.

## Review corrections (B1-SR1, adopted)

- Shared corrections (dev review round 01): Gruntfile.js:156 forces `grunt.option("force", true)`, so grunt and `npm test`
  exit 0 even on task failure — pass criteria compare output transcripts against a "before" capture, never exit codes alone.
  Capture every before-transcript this spec names on a 414cfd6 export under the same Node 14 image first (W00 did not capture
  grunt --help/jshint/concurrent/retire/watch or nodemon). Expected totals and the real-clear list are those in
  `items/B1/spec-review-01.md` (use the updated `tools/ledger.py`, which separates moves, removals and merges); the
  reviewer's per-item check wording there is adopted verbatim and is part of this spec.

## Decisions

| Checkpoint | Decision | Decided by | Time |
| --- | --- | --- | --- |
| C3 | Greenlit after review round 01; corrections adopted as recorded above | Lead (delegated) | 2026-12-06T01:03Z |
