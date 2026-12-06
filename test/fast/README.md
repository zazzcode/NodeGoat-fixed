# Fast dependency-boundary checks

`test/fast/` gives dependency changes a fast, repeatable check of the boundaries that the existing suites reach
slowly (Cypress, 6 minutes or more) or not at all. It uses only Node built-ins and the app's installed
dependencies. It changes no manifest, lockfile, application file or existing test.

Specification: `.zazzles/specs/2026-12-05-1-WT1-fast-checks.md` (run 2026-12-05-1, item WT1).

## Checks

`run.sh` runs these checks in order. Each check prints its own `name exit` line. The script exits 1 if any check fails.
Every wait has a bound.

| Check | Reaches | Asserts |
| --- | --- | --- |
| `readiness` | MongoDB driver connect (`mongodb` 2.2.36 on the original lock; driver 4 or later also supported, see below) | Retries connect (`connectTimeoutMS` 2000) and `ping` until `ok === 1`. Fails after 30 s and prints the last error. |
| `seed` | unchanged `artifacts/db-reset.js` (`NODE_ENV=test`) | Exits 0 within 60 s. |
| `fixture` | driver reads of the seeded data | `MONGODB_URI` equals the disposable URI given to `run.sh`, and `config/config.js` resolves to it. Users sorted by `_id` are exactly `admin`, `user1`, `user2`. Counter `userId` `seq` is 3. There are exactly 3 allocations, for `userId` 1, 2 and 3. |
| `app-http` | `npm start` (`NODE_ENV=test`): Express, body-parser, express-session, nunjucks rendering, marked, needle | Unauthenticated `/dashboard` returns 302 to `/login`. `/login` returns 200 with `id="loginform"`. `user1` (read from `test/e2e/fixtures/users/user.json`) signs in with 302 to `/dashboard`. The dashboard returns 200 with `Total Retirement Savings` and `Update Contributions`. A memo `Memo **wt1-<nonce>**` persists, and `/memos` renders `<strong>wt1-<nonce></strong>` (marked, `sanitize: true`). `/research?url=http://127.0.0.1:<stub>/&symbol=wt1-<nonce>` returns 200 with the page heading and the body of an in-script loopback stub (needle; no egress). `/logout` returns 302 to `/`. `/dashboard` after logout returns 302 to `/login`. |
| `render` | `node server.js` with `NODE_ENV=development` on `PORT=4102` (`WT1_RENDER_PORT`), then once with `NODE_ENV=production`: the app's `.html` view engine (nunjucks `Environment`, autoescape off) over every server-rendered page | Development pass (the only environment whose `environmentalScripts` is non-empty). Signed out: `/login` and `/signup` return 200; `/signup` has no `alert-danger`; `POST /signup` with an empty first name (validation fails, nothing persisted) renders `alert-danger` and `Invalid first name.`; `/tutorial` and `/tutorial/{a1,a2,a3,a4,a5,a6,a7,a8,a9,a10,redos,ssrf}` return 200, each with its `<h1>` title text; `/tutorial/a8` contains the literal `{{ csrftoken } }`. Signed in as `user1` (`user.json`): `/dashboard`, `/profile`, `/contributions`, `/allocations/2`, `/memos` and `/research` (no query) return 200, each with `<li class="active"><i class="fa"></i> <Title></li>`, `id="dashboard-menu-link"` present, `id="benefits-menu-link"` absent and the dropdown `<a href="/profile"><i class="fa fa-user"></i> Profile</a>` present; `/contributions` shows `2 %` in its three percentage cells. `POST /profile` with first name `<script>x</script>` and `bankRouting=abc` (fails the format check, nothing saved) returns 200 with `value="<script>x</script>"` and `href="<script>x</script>"` raw, never `&lt;script&gt;`. `admin` (`admin.json`) signs in with 302 to `/benefits`; `/benefits` returns 200 with `id="benefits-menu-link"`, without `id="dashboard-menu-link"` and without the dropdown Profile item. Every 200 page above contains the raw `<script>document.write("<script src='http://"` from `config/env/development.js` and not `&lt;script&gt;document.write`. Production pass (Express `view cache` and the nunjucks cache on): `/login` (with `id="loginform"`) and `/tutorial/a1` (with its heading) return 200 twice each. Expected strings were derived on the original Swig tree. No assertion reads the HTML comment at `app/views/layout.html:95`. |
| `proxy-addr` | Express `req.ip` / `req.ips` through `proxy-addr` | `require.resolve("proxy-addr")` from the installed Express resolves to the root `node_modules/proxy-addr`; both versions are printed. No file in `server.js` or `app/` sets `"trust proxy"`, so the app reaches proxy-addr only through Express's trust compilation at startup, with the default setting. Standalone Express app built from `node_modules/express`, bound to 127.0.0.1, with `X-Forwarded-For: 203.0.113.5, 198.51.100.7`: default trust gives `127.0.0.1` and `[]`; `loopback` gives `198.51.100.7` and `["198.51.100.7"]`; `loopback, 198.51.100.7` gives `203.0.113.5` and `["203.0.113.5","198.51.100.7"]`; `loopback` without the header gives `127.0.0.1` and `[]`. The app exports no Express instance, so the check cannot probe the app itself. |
| `procfile-forever` | `Procfile` `web:` command: `forever -m 5 server.js` (forever 2.0.0, forever-monitor 2.0.0) | Started under `setsid` with `FOREVER_ROOT=<scratch>/forever`, `NODE_ENV=test`, `PORT=4101`. `/login` returns 200 with `id="loginform"` within 30 s. The forever PID and the `server.js` child PID are recorded from `ps`. `user1` sign-in returns 302 to `/dashboard`. `FOREVER_ROOT=<same> forever stop server.js` exits 0. Within 15 s both PIDs are gone and the port refuses connections. `~/.forever` is not created. If the process-group kill is needed for cleanup, the check fails. |

Server checks (`app-http`, `render`, `procfile-forever`) also assert the following:

- The port refuses connections before start, which detects a stale listener. The probe uses Node `net`, because the image has no nc or ss.
- Process-group membership is read from `/proc` on Linux, because slim images such as `node:24-bookworm-slim` have no `ps`. `ps` is the fallback elsewhere.
- The launched process is alive before each assertion.
- The process group is gone and the port is closed after stop.

All server checks start under `setsid`, so the npm 6 wrapper cannot leave `node server.js` behind.

### Setting a plain SIGTERM observation

Set `WT1_OBSERVE_SIGTERM=1` to add an observation after `procfile-forever` passes. The observation never changes the exit code. It relaunches forever, sends a plain `SIGTERM` to the forever PID and records the outcome. On the original lock the outcome was `forever gone=true, server.js gone=false, port open`. forever-monitor does not forward SIGTERM, so the `server.js` child is orphaned and keeps listening. A host that stops the Procfile process with SIGTERM alone leaves the server running.

### MongoDB driver versions

`readiness` and `fixture` use the app's installed `mongodb` package. The major version in `node_modules/mongodb/package.json` selects the API, with no try/catch probing:

- Before 4 (the original lock has 2.2.36): the callback API. `MongoClient.connect(uri, opts, cb)` yields a Db, and `toArray` and `command` take callbacks.
- 4 or later: the promise API. The checks use `new MongoClient(uri, opts).connect()` and `client.db()`, and `toArray()` and `db.command({ ping: 1 })` return promises. `serverSelectionTimeoutMS` is set to the same 2 s as `connectTimeoutMS`, so each attempt stays bounded.

The assertions and bounds are the same for every driver. `seed` runs `artifacts/db-reset.js` as installed, so it uses whatever API the app code uses.

## Running the checks

Install the dependencies first, in a separate step that has network access. Use the pinned Node 14 image and the unchanged install policy:

```sh
docker run --rm --pull never --platform linux/amd64 --network bridge -v "$PWD:/app" -w /app \
  node@sha256:c0bff0d29a742f40650d5f0305dd581351c10954e6cb6676fc96f47590b9666e npm ci
```

To run the checks with Docker, start a fresh private Mongo 4.0 on an `--internal` network (tmpfs, no egress) and use the same Node 14 image. Container and network names start with `wt1-`, and the script removes them on exit:

```sh
test/fast/docker.sh        # one pass
test/fast/docker.sh 2      # two passes against the same fresh database
WT1_SCRATCH_HOST=/some/dir test/fast/docker.sh   # keep logs in a chosen host directory
```

`docker.sh` accepts these overrides. It prints the images it used, and their image IDs.

| Variable | Default | Purpose |
| --- | --- | --- |
| `WT1_NODE_IMAGE` | `node@sha256:c0bff0d2…` (Node 14.21.3) | image that runs the checks. Install `node_modules` with the same image. |
| `WT1_MONGO_IMAGE` | `mongo@sha256:4ca81c89…` (Mongo 4.0) | private database image |
| `WT1_PULL` | `never` | `docker run --pull` policy (`missing` lets Docker fetch an override image) |
| `WT1_PREFIX` | `wt1-` | prefix for container and network names, so parallel items do not clash |

Example for a driver 7 / Node 24 candidate (after `npm ci` in `node:24-bookworm-slim`):

```sh
WT1_NODE_IMAGE=node:24-bookworm-slim WT1_MONGO_IMAGE=mongo:8.0 WT1_PULL=missing WT1_PREFIX=wm3- test/fast/docker.sh 1
```

To run the checks without Docker, use a Linux host with `setsid` and `ps`, a `node_modules` installed for that platform, and a disposable database:

```sh
MONGODB_URI=mongodb://127.0.0.1:27017/nodegoat_fast test/fast/run.sh
```

`run.sh` exits 2 before any check in these cases:

- `MONGODB_URI` is unset.
- `MONGODB_URI` names no database.
- `MONGODB_URI` names the developer default database `nodegoat`.

Each run writes its logs to a new `wt1-fast.XXXXXX` directory under `$WT1_SCRATCH_BASE`, or under `$TMPDIR`/`/tmp` if that variable is unset:

- `<check>.log` and `<check>.exit` for each check
- the server logs
- `times.txt`
- forever's `FOREVER_ROOT`

The checks use ports 4100 (`WT1_APP_PORT`), 4101 (`WT1_FOREVER_PORT`) and 4102 (`WT1_RENDER_PORT`) on 127.0.0.1, plus ephemeral loopback ports for the needle stub and the proxy-addr app.

## Measured times on the original lockfile

The times below come from `docker.sh 2` on the original `package-lock.json` (SHA-256 `b9ed4989…c2eecc`). The run started at 2026-12-06T00:31Z and used test code identical to this file's commit. It used Node 14.21.3 and npm 6.14.18 in `linux/amd64` images, which ran under emulation on an arm64 macOS host. Times include process start under emulation.

| Check | Run 1 | Run 2 |
| --- | --- | --- |
| readiness | 1.82 s | 0.73 s |
| seed | 1.12 s | 1.16 s |
| fixture | 0.77 s | 0.76 s |
| app-http | 3.33 s | 3.36 s |
| proxy-addr | 0.70 s | 0.71 s |
| procfile-forever | 4.17 s | 3.62 s |
| total (`run.sh`) | 12.0 s | 10.4 s |

The whole `docker.sh 2` invocation took 23 s, including network and container setup. `WT1_OBSERVE_SIGTERM=1` adds about 6 s. The separate `npm ci` took 3 min 34 s, most of it the Cypress binary.

### Times with `render` on the R01 lockfile

`render` was added by run 2026-12-05-1 item R01 (Swig replaced by nunjucks 3.2.4). The times below come from `docker.sh 2` on the R01 `package-lock.json` (SHA-256 `4578391d…93b1`), started at 2026-12-06T01:41Z with the same images and host as above. The test code differed from this file's commit only in this section and in the line wrapping of two `render.js` messages.

| Check | Run 1 | Run 2 |
| --- | --- | --- |
| readiness | 2.19 s | 0.82 s |
| seed | 1.57 s | 1.25 s |
| fixture | 0.87 s | 1.06 s |
| app-http | 3.35 s | 3.45 s |
| render | 4.98 s | 4.72 s |
| proxy-addr | 1.06 s | 0.87 s |
| procfile-forever | 4.31 s | 4.89 s |
| total (`run.sh`) | 18.4 s | 17.1 s |

The whole `docker.sh 2` invocation took 36 s.

### Failure times

A failing check stops at its own bound or sooner:

- `readiness` takes 30 s when Mongo is unavailable.
- `seed` stops when `db-reset.js` exits.
- `procfile-forever` waits up to 15 s for the stop.
- `render` waits up to 30 s for each server start and 10 s for each stop.
- A launched server process that dies fails its check at once.

## Remaining gaps

- **forever `-m 5` restart.** These checks do not assert crash-restart behavior (restart up to 5 times).
- **Plain SIGTERM.** These checks record a plain SIGTERM only as an observation. They do not assert it.
- **Cypress journeys.** These checks do not replace the Cypress journeys (`test/e2e`, `npm run test:ci`) for profile, contributions, benefits, allocations, signup and the tutorial pages. Server-side rendering of these pages is now covered by `render`; their client-side behaviour, and changes to client-side assets, still need the existing browser suite.
- **needle.** The check covers only a plain loopback HTTP GET with a 200 response. It does not cover HTTPS, redirects or error paths.
- **marked.** The check covers one emphasis case. It does not cover the sanitizer's treatment of HTML or links.
- **Other dependencies.** No check here reaches csurf, helmet or dont-sniff-mimetype, because the app has them commented out. serve-favicon, node-esapi (`/profile`) and bcrypt-nodejs (`user-dao.js`) are loaded at startup, so a broken install fails `app-http`, but none of their functions is asserted. bcrypt-nodejs calls are commented out (passwords are plain text), and underscore is loaded only by `config/config.js`.
- **Install step.** These checks do not run `npm ci` or the CI lint, unit or Cypress jobs.
