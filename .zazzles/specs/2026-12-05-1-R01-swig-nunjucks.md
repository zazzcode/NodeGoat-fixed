# R01 — Replace Swig with nunjucks 3.2.4 (no-upgrade replacement + refactor, prod)

| Field | Value |
| --- | --- |
| Run / item | 2026-12-05-1 / R01, kind `replacement/refactor`, prod |
| Playbook | `playbooks/no-upgrade-replacement.md`; `playbooks/test-work-item.md` for the new check |
| Base / branch | WT1 reviewed head / `zazzles/2026-12-05-1-R01-swig-nunjucks` (stacked: adds a check to unmerged test/fast) |
| Evidence | investigations/INV-E-swig.md (design, render proof, previews), INV-E-evidence/swig/ |
| State | greenlit |

## Committer decision

AskUserQuestion #1: replacements/removals approved. Swig 1.4.2 (GHSA-2rq5-699j-x7p6) has no patched release.

## Change (exactly INV-E-swig.md "Exact changes")

1. `npm uninstall swig consolidate && npm install nunjucks@^3.2.4` (consolidate's only use is the Swig registration; reviewer
   re-greps).
2. `server.js`: require swap at lines 8–9; `app.engine` at 116 → native `nunjucks.Environment` + `FileSystemLoader(app/views)`,
   `noCache: !app.enabled("view cache")`, `autoescape: false`, with the commented A3 fix `autoescape: true` moved inside the options;
   delete the `swig.setDefaults` block (134–142). Lines 117–118 unchanged. Not via consolidate (it resets autoescape to true).
3. Templates, exactly `INV-E-evidence/swig/nunjucks-template-edits.diff`: layout.html:77 `!` → `not`; layout.html:95 drop the duplicate
   commented `{% block title %}`; signup.html:52 `||` → `or`; contributions.html:65,73,81 `default(0)` → `default(0, true)`;
   tutorial/a8.html:98 wrap the literal in `{% raw %}…{% endraw %}`. a3.html prose untouched.
4. New check `test/fast/render.js`, added to `run.sh` after app-http and to README: signed in as user1 and as admin, GET `/login`,
   `/signup`, `/dashboard`, `/profile`, `/contributions`, `/allocations/<id>`, `/memos`, `/benefits`, `/research` (only if served
   without internet; else listed gap), `/tutorial` and every `/tutorial/<page>`: status 200, page title/breadcrumb text, admin vs user
   nav, an `environmentalScripts` `<script>` emitted raw, and a profile first name `<script>x</script>` echoed raw (autoescape off).
   It must pass on the WT1 base (Swig) before the swap and fail when autoescape is turned on (negative proof, scratch copy).
- Allowed files: tracked spec, package.json, package-lock.json, server.js, app/views/layout.html, signup.html, contributions.html,
  tutorial/a8.html, test/fast/render.js, test/fast/run.sh, test/fast/README.md.

## Escaping invariant

Autoescape stays off: every intentional XSS teaching point and `{{script}}` must render raw. The PR body lists them (INV-E table).

## Expected audit delta

2 prod paths cleared (`swig` 1.4.2, `uglify-js` 2.4.24); records −2; no new IDs. Residual minimist 0.0.10 via optimist (owner F2).
Collateral: nodemon chokidar 2.1.6 hoisted → nested 2.1.8 (dev, unaffected).

## Item checks

Fast checks incl. render (twice); INV-E `render.js` rerun on the real views (18 identical, 18 differing only at layout line 95);
error-template renders through the error handler; serialized Cypress browser suite (browser-lock) with named outcomes vs W00 64; jshint clean.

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

## Review corrections (R01-SR1, adopted verbatim)

Every blocking (B1, B2) and should-fix (S1–S7) correction and the notes in `items/R01/spec-review-01.md` are adopted in the reviewer's exact wording and are part of this spec; where they conflict with text above, the review wording wins. In particular:
- Expected lock SHA-256 `4578391dd7b93a3b08c6fee85ccdba230e2862d4a2b686c750da7277eea693b1` (package.json `163e64c7…b2c4`), generated from the WT1 head `7daaf23` files.
- Stacked-branch contract (B1): file gate `git diff --name-only --no-renames 7daaf23..HEAD` equals the reviewer's exact allowed list; verification runs the head's own committed `test/fast/run.sh`.
- render check runs its server with `NODE_ENV=development` on `WT1_RENDER_PORT` (default 4102) and asserts the exact raw livereload `<script>document.write(` string and absence of its escaped form (B2); plus the S1 concrete assertions, the S2 production pass and the S3 negative proofs.
- Residual minimist 0.0.10 (prod) clears only when both F2 and R01 land. The stale consolidate/Swig comment in `test/fast/app-http.js:3` stays (outside approval) and the PR body mentions it.
- F2 and R01 conflict in run.sh, test/fast/README.md and the lock: whichever lands second rebases and re-previews.

## Decisions

| Checkpoint | Decision | Decided by | Time |
| --- | --- | --- | --- |
| C3 | Greenlit after adopting every review-01 correction verbatim; no second round | Lead (delegated) | 2026-12-06T01:32Z |
