# R1 — Upgrade grunt-retire 0.3.12 → 1.0.4 (dev, approved major)

| Field | Value |
| --- | --- |
| Run / item | 2026-12-05-1 / R1, kind `upgrade`, Tier 2, dev major |
| Playbook | `playbooks/compatible-major-upgrade.md`; shared `verify-contract.md` |
| Base / branch | `414cfd6` / `zazzles/2026-12-05-1-R1-grunt-retire` (independent) |
| Evidence | investigations/INV-B.md, investigations/INV-B-evidence/previews/r1/ |
| State | greenlit |

## Change

Command (isolated leaf, flags per verify-contract): `npm install grunt-retire@1.0.4 --save-dev --save-exact`.
Expected lock SHA-256 `e244de0f6179cbc32c1fa188f00576990db1392655f6b5a5fdc986b924a28ede`. Allowed files: tracked spec, package.json, package-lock.json.
Predicted delta: Per INV-B r1: lowest release clearing the nested request tree and retire/underscore 1.8.3.

## Expected audit delta

7 dev paths cleared, including U130 `node_modules/retire/node_modules/underscore` (completes W01's residual). No new advisory IDs.

## Item checks

WT1 fast checks; `./node_modules/.bin/grunt retire` behaves as on W00 (capture W00 behavior first on the original install; offline failure mode identical or better) — config key in Gruntfile.js still accepted.

## Halt

Base lock SHA-256 must be `b9ed49893a9d3bcf6fe567cd38fe8168850591e0018f19d3bb0d1f80a4c2eecc` (414cfd6); a different base needs a new preview and review. If another lock-changing item lands on the base first: stop, rebase, re-run the preview, get the new digest reviewed. Never hand-merge a lockfile. C4 on any new failure vs W00/WT1 baseline, new advisory ID, version difference from the preview, or need for an app change.

## Notes

—

## Review corrections (R1-SR1, adopted)

- Shared corrections (dev review round 01): Gruntfile.js:156 forces `grunt.option("force", true)`, so grunt and `npm test`
  exit 0 even on task failure — pass criteria compare output transcripts against a "before" capture, never exit codes alone.
  Capture every before-transcript this spec names on a 414cfd6 export under the same Node 14 image first (W00 did not capture
  grunt --help/jshint/concurrent/retire/watch or nodemon). Expected totals and the real-clear list are those in
  `items/R1/spec-review-01.md` (use the updated `tools/ledger.py`, which separates moves, removals and merges); the
  reviewer's per-item check wording there is adopted verbatim and is part of this spec.

## Decisions

| Checkpoint | Decision | Decided by | Time |
| --- | --- | --- | --- |
| C3 | Greenlit after review round 01; corrections adopted as recorded above | Lead (delegated) | 2026-12-06T01:03Z |
