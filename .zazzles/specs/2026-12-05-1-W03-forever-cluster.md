# W03 — Refresh the Forever production patch cluster and minimist (in range)

| Field | Value |
| --- | --- |
| Run / item | 2026-12-05-1 / W03, kind `upgrade`, Tier 1, in-range patch batch |
| Playbook | `playbooks/tier-1-minor-bump.md`; shared `verify-contract.md` |
| Base / branch | `414cfd6` / `zazzles/2026-12-05-1-W03-forever-cluster` (independent) |
| Evidence | investigations/INV-A.md, investigations/INV-A-evidence/combined-AM/ |
| State | greenlit |

## Change

Command (isolated leaf, flags per verify-contract): `npm update i y18n ini kind-of mixin-deep union-value brace-expansion minimist`.
Expected lock SHA-256 `af04ef39fc031f337ea311a81f99b8a1fe025b0ada0eb89c4dbd7058406cd38c`. Allowed files: tracked spec, package-lock.json.
Predicted delta: Per INV-A combined-AM: i, y18n, ini, kind-of ×6, mixin-deep, set-value ×2 (via union-value 1.0.1), brace-expansion, prettyjson/minimist, plus dev meow/minimist and rc/minimist 1.2.0→1.2.8; the 47-entry duplicate merge (every consumer keeps its version). Union of isolated deltas equals the combined delta (INV-A union check).

## Expected audit delta

14 production paths plus dev rc/meow minimist copies cleared; liftoff/{braces,kind-of,micromatch} ledger 'clears' are merges and do NOT count. No new advisory IDs.

## Item checks

WT1 fast checks (procfile-forever is the Forever boundary proof; app-http); `./node_modules/.bin/jshint .`; `npm test`; nodemon starts (`timeout 15 ./node_modules/.bin/nodemon --exitcrash server.js` reaches /login, then stopped) for the dev-shared copies.

## Halt

Base lock SHA-256 must be `b9ed49893a9d3bcf6fe567cd38fe8168850591e0018f19d3bb0d1f80a4c2eecc` (414cfd6); a different base needs a new preview and review. If another lock-changing item lands on the base first: stop, rebase, re-run the preview, get the new digest reviewed. Never hand-merge a lockfile. C4 on any new failure vs W00/WT1 baseline, new advisory ID, version difference from the preview, or need for an app change.

## Notes

Batch rationale: all patch releases inside declared ranges under one controller family with one shared Procfile/app proof; each member can be isolated by dropping its name from the command.


## Review corrections (W03-SR1, adopted)

- The advisory ID list, real-clear accounting and replacement check wording in `items/W03/spec-review-01.md` are part of this spec
  (B1, S1–S3 adopted verbatim). Real clears: 14 production paths + dev meow/minimist, rc/minimist, make-iterator/kind-of. Ledger:
  records 138→132, paths 189→169 (prod 52→38), occurrences 361→353, alias groups 219→214. liftoff/{kind-of,braces,micromatch}
  removals are merges, not clears. y18n@3.2.1 survives as dev only (record moves prod→dev).
- B2 disposition: ini 1.3.8, brace-expansion 1.1.22 and minimist 1.2.8 are transitive copies the package manager selects
  inside every declared range on their chains, stable, no major/0.x crossing, clearing all assigned advisories. This is the
  acceptable-target rule in `process/02-triage.md` §Resolve targets (3) and the checkpoint guide's permitted transitive refresh,
  not a declared-package overshoot. Lowest clearing versions (1.3.6, 1.1.21, 1.2.6) recorded for the PR body.
- Checks add `./node_modules/.bin/forever --help` and `FOREVER_ROOT=<scratch> ./node_modules/.bin/forever list` (exit 0), and the
  reviewer's nodemon wording; `npm test` runs zero tests and only proves grunt loads — state that in the PR.

## Decisions

| Checkpoint | Decision | Decided by | Time |
| --- | --- | --- | --- |
| C3 | Greenlit after review round 01; corrections adopted as recorded above | Lead (delegated) | 2026-12-06T01:01Z |
