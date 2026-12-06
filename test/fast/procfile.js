"use strict";

// procfile: the Procfile `web:` command must be exactly `node server.js` (no supervisor; the platform restarts crashed
// dynos). The captured command is split on whitespace and launched under setsid with NODE_ENV=test, PORT and the
// disposable MONGODB_URI; the argv is never hard-coded. The live process group must be exactly the launched PID running
// `node server.js`. A SIGTERM to that PID alone must stop it within 15 s and close the port. The process-group kill in
// `finally` is cleanup only and is reported as a failure if it was needed.

const assert = require("assert");
const fs = require("fs");
const path = require("path");
const {
    HttpClient, assertAlive, assertPortFree, form, groupMembers, isGone, killGroup, note, pass, portState, root,
    runMain, scratchDir, startInSession, userFixture, waitFor,
} = require("./lib");

const PORT = Number(process.env.WT1_PROCFILE_PORT || 4101);
const READY_MS = 30000;
const STOP_MS = 15000;
const EXPECTED = "node server.js";

function webCommand() {
    const lines = fs.readFileSync(path.join(root, "Procfile"), "utf8").split("\n");
    const matches = lines.map((line) => /^web:\s*(.+)$/.exec(line)).filter(Boolean);
    assert.strictEqual(matches.length, 1, "Procfile must have exactly one web: line");
    return matches[0][1];
}

// The launched process must be this image's node running exactly `node server.js`. Under user-mode emulation
// (amd64 image on arm64) /proc/<pid>/cmdline is [qemu-*, <node binary>, argv0, ...args]; natively it is
// [argv0, ...args] and the binary is /proc/<pid>/exe.
function assertNodeServer(pid) {
    let tokens = fs.readFileSync(`/proc/${pid}/cmdline`, "utf8").split("\0");
    if (tokens[tokens.length - 1] === "") tokens.pop();
    let exe;
    if (/(^|\/)qemu-[^/]+$/.test(tokens[0])) {
        tokens = tokens.slice(1);
        exe = tokens.shift();
    } else {
        exe = fs.readlinkSync(`/proc/${pid}/exe`);
    }
    assert.strictEqual(fs.realpathSync(exe), fs.realpathSync(process.execPath),
        `launched executable ${exe} is not this node`);
    assert.deepStrictEqual(tokens, ["node", "server.js"], `launched argv ${JSON.stringify(tokens)}`);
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

async function main() {
    const scratch = scratchDir();
    const logDir = path.join(scratch, "logs");

    const command = webCommand();
    assert.strictEqual(command, EXPECTED, `Procfile web: command must be exactly "${EXPECTED}"`);
    pass(`Procfile web: command is "${command}"`);
    const argv = command.split(/\s+/);

    await assertPortFree(PORT, "procfile before start");
    pass(`port ${PORT} free before start`);
    const env = Object.assign({}, process.env, { NODE_ENV: "test", PORT: String(PORT) });
    const child = startInSession(argv[0], argv.slice(1), env, path.join(logDir, "procfile.log"));
    note(`pid/pgid ${child.pid}, NODE_ENV=test, PORT=${PORT}, MONGODB_URI=${env.MONGODB_URI}`);
    let failure = null;
    try {
        const client = new HttpClient(PORT);
        await waitFor("/login 200 with loginform", READY_MS, 500, async () => {
            assertAlive(child, "procfile startup");
            const page = await client.request("/login");
            return page.status === 200 && /id="loginform"/.test(page.body);
        });
        pass("/login 200 with loginform within bound");

        assertAlive(child, "procfile");
        const members = groupMembers(child.pid);
        assert.deepStrictEqual(members.map((proc) => proc.pid), [child.pid],
            `process group must be exactly the launched PID ${child.pid}: ` +
            members.map((proc) => `${proc.pid} ${proc.args}`).join("; "));
        assertNodeServer(child.pid);
        pass(`process group is the single process ${child.pid} (${members[0].args}); no supervisor or wrapper`);

        assertAlive(child, "procfile");
        const fixture = userFixture();
        await client.request("/login");
        assertAlive(child, "procfile");
        const signIn = await client.request("/login", {
            method: "POST",
            body: form({ userName: fixture.user, password: fixture.pass }),
        });
        assert.strictEqual(signIn.status, 302);
        assert.strictEqual(signIn.location, "/dashboard");
        pass(`${fixture.user} signs in through the Procfile-launched server`);

        assertAlive(child, "procfile");
        process.kill(child.pid, "SIGTERM");
        await waitFor("launched PID gone and port closed after SIGTERM", STOP_MS, 250, async () =>
            (child.exited || isGone(child.pid)) && (await portState(PORT)) === "closed");
        pass(`SIGTERM: ${child.pid} gone, port ${PORT} refuses connections`);
    } catch (error) {
        failure = error;
    } finally {
        if (await cleanup(child)) {
            failure = failure || new Error("process-group cleanup was needed after the SIGTERM stop");
        }
    }
    if (failure) throw failure;
}

runMain(main);
