"use strict";

// app-http: `npm start` (NODE_ENV=test) through Express, body-parser, express-session, consolidate + Swig rendering,
// marked (memo Markdown) and needle (/research against an in-script loopback stub; no egress).
// Assertions extend the Round 2 baseline http-smoke.js with a parameterized port and a per-run nonce.

const assert = require("assert");
const crypto = require("crypto");
const http = require("http");
const path = require("path");
const {
    HttpClient, assertAlive, assertPortFree, form, groupMembers, killGroup, note, pass, portState, runMain, scratchDir,
    startInSession, userFixture, waitFor,
} = require("./lib");

const PORT = Number(process.env.WT1_APP_PORT || 4100);
const READY_MS = 30000;
const STOP_MS = 10000;

function startStub(marker) {
    const server = http.createServer((req, res) => {
        res.writeHead(200, { "Content-Type": "text/plain" });
        res.end(`${marker} ${req.url}`);
    });
    return new Promise((resolve, reject) => {
        server.once("error", reject);
        server.listen(0, "127.0.0.1", () => resolve(server));
    });
}

async function exercise(child, client, nonce, stubPort, stubMarker) {
    const fixture = userFixture();
    const alive = () => assertAlive(child, "app-http");

    alive();
    const preLogin = await client.request("/dashboard");
    assert.strictEqual(preLogin.status, 302);
    assert.strictEqual(preLogin.location, "/login");
    pass("unauthenticated /dashboard redirects to /login");

    alive();
    const loginPage = await client.request("/login");
    assert.strictEqual(loginPage.status, 200);
    assert.match(loginPage.body, /id="loginform"/);
    pass("/login renders the login form");

    alive();
    const signIn = await client.request("/login", {
        method: "POST",
        body: form({ userName: fixture.user, password: fixture.pass }),
    });
    assert.strictEqual(signIn.status, 302);
    assert.strictEqual(signIn.location, "/dashboard");
    pass(`${fixture.user} signs in and is redirected to /dashboard`);

    alive();
    const dashboard = await client.request("/dashboard");
    assert.strictEqual(dashboard.status, 200);
    assert.match(dashboard.body, /Total Retirement Savings/);
    assert.match(dashboard.body, /Update Contributions/);
    pass("authenticated /dashboard renders");

    alive();
    const memoForm = await client.request("/memos");
    assert.strictEqual(memoForm.status, 200);
    assert.match(memoForm.body, /name="memo"/);
    const word = `wt1-${nonce}`;
    alive();
    const saved = await client.request("/memos", { method: "POST", body: form({ memo: `Memo **${word}**` }) });
    assert.ok([200, 302].includes(saved.status), `memo POST status ${saved.status}`);
    if (saved.status === 302) assert.strictEqual(saved.location, "/memos");
    alive();
    const memoList = await client.request("/memos");
    assert.strictEqual(memoList.status, 200);
    assert.ok(memoList.body.includes(`<strong>${word}</strong>`), "memo Markdown rendered by marked");
    pass("memo persists and /memos renders **nonce** as <strong> (marked)");

    alive();
    const target = `http://127.0.0.1:${stubPort}/`;
    const research = await client.request(`/research?url=${encodeURIComponent(target)}&symbol=${word}`);
    assert.strictEqual(research.status, 200);
    assert.ok(research.body.includes("The following is the stock information you requested."));
    assert.ok(research.body.includes(`${stubMarker} /${word}`), "needle fetched the loopback stub");
    pass("/research fetches the loopback stub through needle");

    alive();
    const logout = await client.request("/logout");
    assert.strictEqual(logout.status, 302);
    assert.strictEqual(logout.location, "/");
    alive();
    const postLogout = await client.request("/dashboard");
    assert.strictEqual(postLogout.status, 302);
    assert.strictEqual(postLogout.location, "/login");
    pass("/logout redirects to / and ends dashboard access");
}

async function main() {
    const logFile = path.join(scratchDir(), "logs", "app-http-server.log");
    const nonce = crypto.randomBytes(6).toString("hex");
    const stubMarker = `wt1-needle-stub-${nonce}`;
    const stub = await startStub(stubMarker);
    await assertPortFree(PORT, "app-http before start");
    pass(`port ${PORT} free before start`);

    const env = Object.assign({}, process.env, { NODE_ENV: "test", PORT: String(PORT) });
    const child = startInSession("npm", ["start"], env, logFile);
    note(`npm start pid/pgid ${child.pid}, NODE_ENV=test, PORT=${PORT}, server log ${logFile}`);
    let failure = null;
    try {
        const client = new HttpClient(PORT);
        await waitFor("/login 200", READY_MS, 500, async () => {
            assertAlive(child, "app-http startup");
            return (await client.request("/login")).status === 200;
        });
        pass("server ready");
        await exercise(child, new HttpClient(PORT), nonce, stub.address().port, stubMarker);
    } catch (error) {
        failure = error;
    } finally {
        killGroup(child.pid, "SIGTERM");
        try {
            await waitFor("process group gone and port closed", STOP_MS, 250, async () =>
                groupMembers(child.pid).length === 0 && (await portState(PORT)) === "closed");
            pass(`stopped: process group gone and port ${PORT} refuses connections`);
        } catch (error) {
            killGroup(child.pid, "SIGKILL");
            failure = failure || error;
        }
        await new Promise((resolve) => stub.close(resolve));
    }
    if (failure) throw failure;
}

runMain(main);
