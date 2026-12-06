# B2 — Refresh jsprim, is-my-json-valid, websocket-driver (dev, 0.x child minors)

| Field | Value |
| --- | --- |
| Run / item | 2026-12-05-1 / B2, kind `upgrade`, Tier 2, in-range parents with 0.x child minors |
| Playbook | `playbooks/parent-upgrade.md`; shared `verify-contract.md` |
| Base / branch | `414cfd6` / `zazzles/2026-12-05-1-B2-dev-json-schema` (independent) |
| Evidence | investigations/INV-B.md, investigations/INV-B-evidence/previews/b2/ |
| State | greenlit |

## Change

Command (isolated leaf, flags per verify-contract): `npm update jsprim is-my-json-valid websocket-driver`.
Expected lock SHA-256 `f07581e0231621edd4d77635d9bb8901830efba1101c3debf2458bdf2cfd5f95`. Allowed files: tracked spec, package-lock.json.
Predicted delta: Per INV-B b2: json-schema/websocket-* cross 0.x minors; jsonpointer crosses a major (transitive).

## Expected audit delta

4 dev paths cleared. No new advisory IDs.

## Item checks

WT1 fast checks; `npm test`; `./node_modules/.bin/grunt watch` loads (start then stop within 10 s) for tiny-lr/websocket.

## Halt

Base lock SHA-256 must be `b9ed49893a9d3bcf6fe567cd38fe8168850591e0018f19d3bb0d1f80a4c2eecc` (414cfd6); a different base needs a new preview and review. If another lock-changing item lands on the base first: stop, rebase, re-run the preview, get the new digest reviewed. Never hand-merge a lockfile. C4 on any new failure vs W00/WT1 baseline, new advisory ID, version difference from the preview, or need for an app change.

## Notes

—

## Review corrections (B2-SR1, adopted)

- Shared corrections (dev review round 01): Gruntfile.js:156 forces `grunt.option("force", true)`, so grunt and `npm test`
  exit 0 even on task failure — pass criteria compare output transcripts against a "before" capture, never exit codes alone.
  Capture every before-transcript this spec names on a 414cfd6 export under the same Node 14 image first (W00 did not capture
  grunt --help/jshint/concurrent/retire/watch or nodemon). Expected totals and the real-clear list are those in
  `items/B2/spec-review-01.md` (use the updated `tools/ledger.py`, which separates moves, removals and merges); the
  reviewer's per-item check wording there is adopted verbatim and is part of this spec.

## Decisions

| Checkpoint | Decision | Decided by | Time |
| --- | --- | --- | --- |
| C3 | Greenlit after review round 01; corrections adopted as recorded above | Lead (delegated) | 2026-12-06T01:03Z |
