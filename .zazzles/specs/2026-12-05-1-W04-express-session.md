# W04 — Refresh express-session to 1.18.2 (in range)

| Field | Value |
| --- | --- |
| Run / item | 2026-12-05-1 / W04, kind `upgrade`, Tier 1, in-range refresh |
| Playbook | `playbooks/tier-1-minor-bump.md`; shared `verify-contract.md` |
| Base / branch | `414cfd6` / `zazzles/2026-12-05-1-W04-express-session` (independent) |
| Evidence | investigations/INV-A.md, investigations/INV-A-evidence/express-session/ and express-session-1182/ |
| State | greenlit |

## Change

Command: superseded — see Review corrections below.
Expected lock SHA-256: see Review corrections. Allowed files: tracked spec, package-lock.json.
Predicted delta: Per INV-A express-session preview: express-session 1.15.6→1.19.0, on-headers cleared, express-session's own cookie dependency moves off 0.3.1 (verify), parseurl 1.3.2→1.3.3 hoisted (shared with express).

## Expected audit delta

Clears on-headers; `node_modules/cookie` 0.3.1 stays affected while csurf pins it (replacement wave). No new advisory IDs.

## Item checks

WT1 fast checks (session kept across dashboard and memo, logout). Spec reviewer: confirm whether 1.18.2 (lowest clearing for on-headers) would leave a cookie advisory that 1.19.0 clears; if 1.18.2 clears the same set, change to `npm update express-session --before=2025-07-18T00:00:00Z` (INV-A express-session-1182).

## Halt

Base lock SHA-256 must be `b9ed49893a9d3bcf6fe567cd38fe8168850591e0018f19d3bb0d1f80a4c2eecc` (414cfd6); a different base needs a new preview and review. If another lock-changing item lands on the base first: stop, rebase, re-run the preview, get the new digest reviewed. Never hand-merge a lockfile. C4 on any new failure vs W00/WT1 baseline, new advisory ID, version difference from the preview, or need for an app change.

## Notes

—


## Review corrections (W04-SR1, adopted)

- B1: lowest clearing release is 1.18.2 (first with on-headers `~1.1.0`; pins cookie 0.7.2 exactly, clearing the same set as
  1.19.0). Command: `npm update express-session --before=2025-07-18T00:00:00Z` (contract flags). Expected lock SHA-256
  `80f730ad3707d36412ea8ef9fa4afca6aeaee06373bab91d4ad6fcf9385cba9e`. `--before` here selects the lowest clearing in-range
  release for this command only; it does not change project release-age policy.
- B2: advisory GHSA-76c9-3jph-rj3q (on-headers). Delta: express-session 1.15.6→1.18.2; crc 3.4.4 removed; nested cookie 0.7.2,
  cookie-signature 1.0.7, depd 2.0.0, safe-buffer 5.2.1 added; parseurl 1.3.2→1.3.3. Root cookie 0.3.1 remains, held by exact
  pins in express 4.16.4 (cleared by WM1) and csurf 1.9.0 (replacement wave).
- Session proof is WT1 app-http (session across dashboard, memo, logout).

## Decisions

| Checkpoint | Decision | Decided by | Time |
| --- | --- | --- | --- |
| C3 | Greenlit after review round 01; corrections adopted as recorded above | Lead (delegated) | 2026-12-06T01:01Z |


## Evidence (implementer, 2026-12-06)

| Check | Result |
| --- | --- |
| Lock command | `npm update express-session --before=2025-07-18T00:00:00Z --package-lock-only --ignore-scripts --no-audit --cache ./npm-cache`, exit 0, SHA-256 `80f730ad...cba9e` = expected; manifest unchanged |
| Changed files vs 414cfd6 | spec, package-lock.json only |
| `npm ci` (Node 14.21.3) | exit 0, 967 packages; express-session 1.18.2, on-headers 1.1.0, parseurl 1.3.3, root cookie 0.3.1, nested express-session cookie 0.7.2 |
| WT1 fast checks (`docker.sh 1`) | all six checks exit 0, total 25.0 s; app-http: sign-in, dashboard, memo, logout ends access |
| Enriched audit | records 138->137, paths 189->188 (prod 52->51), occurrences 361->360, alias-grouped 219->218; cleared on-headers 1.0.1 (GHSA-76c9-3jph-rj3q, npm-advisory:1106812); no new IDs |
| Native audit | all 158->156 (low 8->6), prod 54->52; express-session and on-headers entries cleared; none added |
| Residual | node_modules/cookie 0.3.1 (npm-advisory:1103907) held by exact pins in express 4.16.4 and csurf 1.9.0 |
