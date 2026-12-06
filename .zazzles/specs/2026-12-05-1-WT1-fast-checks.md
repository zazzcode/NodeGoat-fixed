# WT1 — Fast tracked dependency-boundary checks (tests only)

| Field | Value |
| --- | --- |
| Run / item | 2026-12-05-1 / WT1, kind `test` |
| Playbook | `.agents/skills/zazzles-dependency-remediation/playbooks/test-work-item.md` |
| Base | `delivery/master` 414cfd6 (independent PR; no prerequisite) |
| Branch | `zazzles/2026-12-05-1-WT1-fast-checks` |
| Tracked spec path | `.zazzles/specs/2026-12-05-1-WT1-fast-checks.md` |
| State | greenlit |

## Purpose

Give every later dependency item a fast, tracked, repeatable command that exercises the dependency boundaries the
existing suites reach slowly (Cypress 6m+) or not at all. It changes no package manifest, lockfile, application file,
existing test, assertion, timeout or retry.

## Allowed changes

New files only, under `test/fast/`:

- `test/fast/README.md` — what each check reaches, how to run it, measured time on the original lock, remaining gaps.
- `test/fast/run.sh` — POSIX sh entry point. Requires `MONGODB_URI` pointing to a disposable database; never uses the
  developer default database. Runs, in order, each as a named check with its own exit code: readiness, seed, fixture,
  app-http, proxy-addr, procfile-forever. Prints `name exit` lines and exits non-zero if any check fails.
- `test/fast/*.js` — Node scripts using only Node built-ins plus the app's own installed dependencies (no new packages).
- `test/fast/docker.sh` (optional) — runs `run.sh` against a private internal-network `mongo` container and the pinned
  Node 14 image from the run context, cleaning up on exit.

## Checks and what they must assert

Common rules: `run.sh` exits 2 if `MONGODB_URI` is unset or names database `nodegoat` (default-database guard).
`NODE_ENV=test` for seed, app-http and procfile-forever (record it). Each server check asserts its port is free before
start (Node `net` probe; the image has no nc/ss), checks the launched process is alive before each assertion, and asserts
the port is free again after stop. Servers start under `setsid` so the npm 6 wrapper cannot leave `node server.js` behind.
Credentials are read from `test/e2e/fixtures/users/user.json` (user1), not copied.

| Check | Reaches | Observable assertions |
| --- | --- | --- |
| readiness | MongoDB driver connect | retry connect (`connectTimeoutMS` 2000) + `ping` until ok, 30 s total bound; fails clearly otherwise |
| seed | `artifacts/db-reset.js` unchanged | exit 0 |
| fixture | driver read of seeded data | URI equals the disposable one; users are exactly admin/user1/user2; counter `seq` is 3; 3 allocations |
| app-http | `npm start`: Express, body-parser, express-session, Swig rendering, consolidate, marked | unauthenticated `/dashboard` → 302 `/login`; `/login` 200 with `id="loginform"`; user1 sign-in 302 `/dashboard`; dashboard 200 with its known text; memo POST containing `**<nonce>**` persists and `/memos` renders `<strong><nonce></strong>` (marked boundary); `/logout` 302 `/`; post-logout dashboard 302 `/login`. Needle (`/research`) is asserted only if a loopback stub can serve it without internet; otherwise listed as a gap. |
| proxy-addr | Standalone Express app built from `<checkout>/node_modules/express` (the app exports no instance and never sets `trust proxy` or reads `req.ip`); assert `require.resolve` of proxy-addr from express is the root `node_modules/proxy-addr`; bind 127.0.0.1 | with `X-Forwarded-For: 203.0.113.5, 198.51.100.7`: default trust → ip `127.0.0.1`, ips `[]`; `loopback` → ip `198.51.100.7`, ips `["198.51.100.7"]`; `loopback, 198.51.100.7` → ip `203.0.113.5`, ips `["203.0.113.5","198.51.100.7"]`; `loopback` without header → ip `127.0.0.1`, ips `[]`. Values derived from source by the reviewer; confirm on the original install, and halt (C4) if they differ. |
| procfile-forever | `Procfile` `web:` command (forever 2.0.0 runs in the foreground; forever-monitor does not forward SIGTERM) | launch `./node_modules/.bin/forever -m 5 server.js` under `setsid` with `FOREVER_ROOT=<scratch>`; record forever and child PIDs; `/login` ready within bound; user1 sign-in succeeds; stop with `FOREVER_ROOT=<scratch> ./node_modules/.bin/forever stop server.js`; within 15 s both PIDs gone and port refuses connections. Process-group kill is cleanup only. Plain SIGTERM behavior is recorded as an observation, not an assertion. `-m 5` crash-restart is a listed gap. |

The app-http assertions must be at least as strong as the Round 2 harness `http-smoke.js`
(`/Users/michael/Dev/vulnerable/NodeGoat-remediation-round-2/.zazzles/runs/2026-12-05-1/baseline/harness/`). Reuse its
logic with a parameterized port. Each wait has an explicit bound.

## Acceptance

1. On the original lockfile (`npm ci` under the pinned Node 14 image, unchanged install policy, as a separate step with
   network), `test/fast/run.sh` passes twice in a row against a fresh private Mongo 4.0 fixture on an internal network.
   Record wall time per check and total, and that amd64 images run under emulation on this arm64 host.
2. Negative proof with one real fault per check, in disposable copies only: Mongo stopped (readiness); user2 deleted
   (fixture); wrong password (app-http); a patched scratch copy of proxy-addr ignoring trust (proxy-addr); stopping only the
   forever process (procfile-forever, should show the orphan). Record outcomes. Committed files unchanged by this proof.
3. `git diff --name-only 414cfd6..HEAD` lists only the tracked spec and files under `test/fast/`.
   `package.json` and `package-lock.json` SHA-256 unchanged.
4. `./node_modules/.bin/jshint .` exits 0 on the item branch (CI lints the whole repo; Gruntfile covers `test/**`).

## Halt conditions

Stop and return a C4 question if any check needs a dependency, manifest, application or existing-test change; if the
original lock does not pass twice; if a check cannot be made deterministic within 2 attempts; if any network access beyond
loopback and the private test network is needed at check time; if anything writes outside scratch, `FOREVER_ROOT` or the
test database; or if a check would pass only by weakening an assertion in this spec.

## Docker wrapper

`test/fast/docker.sh` (optional): containers prefixed `wt1-`, `--pull never`, private internal network, tmpfs Mongo data.

## Decisions

| Checkpoint | Decision | Decided by | Time |
| --- | --- | --- | --- |
| C3 | Greenlit after adopting every blocking and should-fix correction from `items/WT1/spec-review-01.md` in the reviewer's own wording (B1, B2, S1–S10); notes N1–N5 accepted. No second round: no blocker remains outside reviewer-authored text; the PR review re-checks. | Lead (delegated) | 2026-12-06T00:17Z |

## Change log

- C4 2026-12-06 (Lead delegated): dual-driver support and image overrides for WM3; no assertion changed.
