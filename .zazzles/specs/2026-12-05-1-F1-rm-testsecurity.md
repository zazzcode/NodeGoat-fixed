# F1 — Retire the dormant `testsecurity` chain (RM-SEC, folds R02)

| Field | Value |
| --- | --- |
| Run / item | 2026-12-05-1 / F1, kind `removal/refactor`, dev |
| Playbook | `playbooks/no-upgrade-replacement.md` |
| Base / branch | `414cfd6` / `zazzles/2026-12-05-1-F1-rm-testsecurity` (independent) |
| Evidence | investigations/INV-F.md §4 F1, INV-F-evidence/previews/ch-F1 and iso-F1; INV-E-grunt-npm.md (R02) |
| State | draft |

## Committer decision

Committer answered (2026-12-06, AskUserQuestion #2): delete `test/security/profile-test.js`, the `testsecurity` task, in its own
reviewed PR explaining what is lost and how to restore it. R02 (grunt-npm-install) is folded in: its only caller is the
`testsecurity` `if` block, so Option A's `chromedriver-missing` stub is unnecessary once the chain is gone.

## Change

- Command: `npm uninstall grunt-if selenium-webdriver zaproxy should async grunt-npm-install`.
  Before running, the reviewer confirms with `grep -rn` across app/, config/, test/, server.js, Gruntfile.js, artifacts/ that
  each of these six names has no user other than `test/security/profile-test.js` and the Gruntfile blocks below (`async` in
  particular). Any other user → drop that name and record it.
- `Gruntfile.js`: remove the `if:` config block (incl. `testSecurityDependenciesInstalled` and its console hints),
  `mochaTest.security`, `grunt.loadNpmTasks("grunt-if")`, `grunt.loadNpmTasks("grunt-npm-install")`, and the
  `grunt.registerTask("testsecurity", …)` line. Nothing else.
- Delete `test/security/profile-test.js` (and the `test/security/` directory if then empty).
- Allowed files: tracked spec, package.json, package-lock.json, Gruntfile.js, test/security/profile-test.js (deleted).

## What is lost and how to restore (PR body must state)

`grunt testsecurity` ran a selenium-webdriver 2.53 + chromedriver + OWASP ZAP proxy profile test. It is manual, not in CI or npm
scripts, and on Node 14 its auto-install step already crashes (`cb.apply is not a function`, INV-E). Restore: `git revert` the fix
commit, then provide chromedriver and a ZAP proxy manually.

## Expected audit delta

Chained preview (on the combined lock) cleared 33 paths: all grunt-if/nyc/coveralls, selenium-webdriver ×4, zaproxy ×7. On
414cfd6 the reviewer's preview gives the exact numbers. Enriched audit must run (no exit 3), since grunt-if's git tarball leaves.

## Item checks

WT1 fast checks; `grunt --help` task list equals base minus `testsecurity`, `if`, `npm-install`; `npm test` transcript equals base;
`grunt jshint` and `./node_modules/.bin/jshint .` clean; `grep -rn "testsecurity\|profile-test\|grunt-if\|zaproxy\|selenium" `
over tracked files outside .zazzles returns only README/docs mentions, each listed in the PR body (do not edit docs unless the review
says to).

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

## Review corrections (F1-SR1, adopted verbatim)

Every should-fix and note correction in `items/F1/spec-review-01.md` is adopted in the reviewer's exact wording and is part of this spec. Where it conflicts with the text above, the review wording wins. That includes the expected lock digest, the expected audit delta, the exact Gruntfile edit and file SHA, the transcript-capture method and the zero-match `git grep` check.
- Expected lock SHA-256 `cdad33ae06ebcfc336b1d28ccabd1424646fca689ad1d0dfbdc0d6b862cd9298`. If any of the six names has another user, stop with a C4 and re-preview. Do not drop the name silently.
- Restore steps (PR body): revert, then `npm install --no-save chromedriver@^2.21.2` and run a ZAP proxy manually.

## Decisions

| Checkpoint | Decision | Decided by | Time |
| --- | --- | --- | --- |
| C3 | Greenlit after adopting the review-01 corrections verbatim (no blocking findings) | Lead (delegated) | 2026-12-06T01:33Z |
