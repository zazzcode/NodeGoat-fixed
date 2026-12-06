"use strict";

// procfile-forever: the Procfile `web:` command, `./node_modules/.bin/forever -m 5 server.js` (forever 2.0.0 runs in
// the foreground; forever-monitor does not forward SIGTERM to its child). Launched under setsid with
// FOREVER_ROOT=<scratch>/forever; stopped with `forever stop server.js`; both PIDs must be gone and the port closed.
// The process-group kill in `finally` is cleanup only and is reported as a failure if it was needed.
// Set WT1_OBSERVE_SIGTERM=1 to also record (not assert) what a plain SIGTERM to the forever PID does.

const assert = require("assert");
const childProcess = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");
const {
    HttpClient, assertAlive, assertPortFree, form, groupMembers, isGone, killGroup, note, pass, portState, root,
    runMain, scratchDir, sleep, startInSession, userFixture, waitFor,
} = require("./lib");

const PORT = Number(process.env.WT1_FOREVER_PORT || 4101);
const READY_MS = 30000;
const STOP_MS = 15000;
const FOREVER = path.join(".", "node_modules", ".bin", "forever");

function launch(foreverRoot, logFile) {
    const env = Object.assign({}, process.env, { NODE_ENV: "test", PORT: String(PORT), FOREVER_ROOT: foreverRoot });
    return startInSession(FOREVER, ["-m", "5", "server.js"], env, logFile);
}

async function waitReady(child) {
    const client = new HttpClient(PORT);
    await waitFor("/login 200 with loginform", READY_MS, 500, async () => {
        assertAlive(child, "procfile-forever startup");
        const page = await client.request("/login");
        return page.status === 200 && /id="loginform"/.test(page.body);
    });
}

function serverChild(foreverPid) {
    const children = groupMembers(foreverPid)
        .filter((proc) => proc.ppid === foreverPid && /server\.js/.test(proc.args));
    assert.strictEqual(children.length, 1, `exactly one server.js child of forever ${foreverPid}`);
    return children[0].pid;
}

// Returns true when live (non-zombie) members of the launched process group had to be killed.
async function cleanup(child) {
    const live = groupMembers(child.pid);
    if (!live.length) return false;
    note(`cleanup kills live group members: ${live.map((proc) => `${proc.pid} ${proc.args}`).join("; ")}`);
    killGroup(child.pid, "SIGKILL");
    await waitFor("cleanup", 5000, 100, async () => groupMembers(child.pid).length === 0);
    return true;
}

async function observeSigterm(foreverRoot, logDir) {
    await assertPortFree(PORT, "observation before start");
    const child = launch(foreverRoot, path.join(logDir, "procfile-forever-observe.log"));
    try {
        await waitReady(child);
        const childPid = serverChild(child.pid);
        process.kill(child.pid, "SIGTERM");
        await sleep(3000);
        note(`OBSERVATION plain SIGTERM to forever ${child.pid}: forever gone=${child.exited || isGone(child.pid)}, ` +
            `server.js ${childPid} gone=${isGone(childPid)}, port ${PORT} ${await portState(PORT)}`);
    } finally {
        await cleanup(child);
    }
}

async function main() {
    const scratch = scratchDir();
    const foreverRoot = path.join(scratch, "forever");
    const logDir = path.join(scratch, "logs");
    fs.mkdirSync(foreverRoot, { recursive: true });
    const homeForever = path.join(os.homedir(), ".forever");
    const homeForeverBefore = fs.existsSync(homeForever);

    await assertPortFree(PORT, "procfile-forever before start");
    pass(`port ${PORT} free before start`);
    const child = launch(foreverRoot, path.join(logDir, "procfile-forever.log"));
    note(`forever pid/pgid ${child.pid}, NODE_ENV=test, PORT=${PORT}, FOREVER_ROOT=${foreverRoot}`);
    let failure = null;
    try {
        await waitReady(child);
        pass("/login 200 with loginform within bound");
        const childPid = serverChild(child.pid);
        note(`server.js child pid ${childPid}`);

        assertAlive(child, "procfile-forever");
        const fixture = userFixture();
        const client = new HttpClient(PORT);
        await client.request("/login");
        assertAlive(child, "procfile-forever");
        const signIn = await client.request("/login", {
            method: "POST",
            body: form({ userName: fixture.user, password: fixture.pass }),
        });
        assert.strictEqual(signIn.status, 302);
        assert.strictEqual(signIn.location, "/dashboard");
        pass(`${fixture.user} signs in through the forever-launched server`);

        assertAlive(child, "procfile-forever");
        const stop = childProcess.spawnSync(FOREVER, ["stop", "server.js"], {
            cwd: root,
            env: Object.assign({}, process.env, { FOREVER_ROOT: foreverRoot }),
            encoding: "utf8",
            timeout: STOP_MS,
        });
        process.stdout.write(stop.stdout || "");
        process.stderr.write(stop.stderr || "");
        assert.strictEqual(stop.status, 0, `forever stop exit ${stop.status} ${stop.error ? stop.error.message : ""}`);
        await waitFor("forever and server.js gone, port closed", STOP_MS, 250, async () =>
            (child.exited || isGone(child.pid)) && isGone(childPid) && (await portState(PORT)) === "closed");
        pass(`forever stop: forever ${child.pid} and server.js ${childPid} gone, port ${PORT} refuses connections`);
        assert.ok(homeForeverBefore || !fs.existsSync(homeForever), `${homeForever} was created outside FOREVER_ROOT`);
    } catch (error) {
        failure = error;
    } finally {
        if (await cleanup(child)) {
            failure = failure || new Error("process-group cleanup was needed after the forever stop");
        }
    }
    if (failure) throw failure;
    if (process.env.WT1_OBSERVE_SIGTERM === "1") await observeSigterm(foreverRoot, logDir);
}

runMain(main);
