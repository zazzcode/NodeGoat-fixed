"use strict";

// Shared helpers for the fast dependency-boundary checks (test/fast).
// Node built-ins only. Run from the checkout root (run.sh enforces this).

const assert = require("assert");
const childProcess = require("child_process");
const fs = require("fs");
const http = require("http");
const net = require("net");
const path = require("path");
const { URLSearchParams } = require("url");

const root = process.cwd();

function appModule(name) {
    return require(path.join(root, "node_modules", name));
}

function pass(message) {
    process.stdout.write(`PASS ${message}\n`);
}

function note(message) {
    process.stdout.write(`NOTE ${message}\n`);
}

function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

function scratchDir() {
    const dir = process.env.WT1_SCRATCH;
    assert.ok(dir && path.isAbsolute(dir), "WT1_SCRATCH must be an absolute scratch directory");
    return dir;
}

// Resolves "open" when something accepts on 127.0.0.1:port, "closed" on ECONNREFUSED.
function portState(port) {
    return new Promise((resolve, reject) => {
        const socket = net.createConnection({ host: "127.0.0.1", port });
        socket.setTimeout(1000, () => socket.destroy(new Error(`TCP probe of port ${port} timed out`)));
        socket.once("connect", () => {
            socket.destroy();
            resolve("open");
        });
        socket.once("error", (error) => {
            if (error.code === "ECONNREFUSED") resolve("closed");
            else reject(error);
        });
    });
}

async function assertPortFree(port, label) {
    assert.strictEqual(await portState(port), "closed", `${label}: port ${port} must refuse connections`);
}

async function waitFor(label, boundMs, intervalMs, probe) {
    const deadline = Date.now() + boundMs;
    let lastError = null;
    while (Date.now() < deadline) {
        try {
            if (await probe()) return;
        } catch (error) {
            if (error.fatal) throw error;
            lastError = error;
        }
        await sleep(intervalMs);
    }
    const detail = lastError ? ` (last error: ${lastError.message})` : "";
    throw new Error(`${label} not reached within ${boundMs} ms${detail}`);
}

// A process is gone when it no longer exists or is a zombie that has already exited.
function isGone(pid) {
    try {
        const stat = fs.readFileSync(`/proc/${pid}/stat`, "utf8");
        const state = stat.slice(stat.lastIndexOf(")") + 2, stat.lastIndexOf(")") + 3);
        return state === "Z" || state === "X";
    } catch (error) {
        if (error.code !== "ENOENT" && error.code !== "ENOTDIR") throw error;
        if (fs.existsSync("/proc/self/stat")) return true;
    }
    try {
        process.kill(pid, 0);
        return false;
    } catch (error) {
        return error.code === "ESRCH";
    }
}

function groupMembers(pgid) {
    const out = childProcess.execFileSync("ps", ["-e", "-o", "pid=,ppid=,pgid=,args="], { encoding: "utf8" });
    return out.split("\n").map((line) => line.trim()).filter(Boolean).map((line) => {
        const parts = line.split(/\s+/);
        return {
            pid: Number(parts[0]),
            ppid: Number(parts[1]),
            pgid: Number(parts[2]),
            args: parts.slice(3).join(" "),
        };
    }).filter((proc) => proc.pgid === pgid && !isGone(proc.pid));
}

function killGroup(pgid, signal) {
    try {
        process.kill(-pgid, signal);
        return true;
    } catch (error) {
        if (error.code === "ESRCH") return false;
        throw error;
    }
}

// Start a command in its own session and process group (util-linux setsid execs in place,
// so the returned PID is the group leader). Output goes to logFile.
function startInSession(command, args, env, logFile) {
    const fd = fs.openSync(logFile, "a");
    const child = childProcess.spawn("setsid", [command].concat(args), {
        cwd: root,
        env,
        stdio: ["ignore", fd, fd],
    });
    fs.closeSync(fd);
    child.exited = false;
    child.on("exit", () => { child.exited = true; });
    return child;
}

// Throws a fatal error (waitFor stops at once) when the launched process has exited.
function assertAlive(child, label) {
    if (!child.exited && !isGone(child.pid)) return;
    const error = new Error(`${label}: launched process ${child.pid} must still be running`);
    error.fatal = true;
    throw error;
}

class HttpClient {
    constructor(port) {
        this.port = port;
        this.cookies = new Map();
    }

    request(route, options = {}) {
        return new Promise((resolve, reject) => {
            const headers = Object.assign({}, options.headers || {});
            if (this.cookies.size) headers.Cookie = Array.from(this.cookies.values()).join("; ");
            if (options.body) {
                headers["Content-Type"] = "application/x-www-form-urlencoded";
                headers["Content-Length"] = Buffer.byteLength(options.body);
            }
            const req = http.request({
                hostname: "127.0.0.1",
                port: this.port,
                path: route,
                method: options.method || "GET",
                headers,
                timeout: 5000,
            }, (res) => {
                for (const cookie of res.headers["set-cookie"] || []) {
                    const entry = cookie.split(";", 1)[0];
                    this.cookies.set(entry.split("=", 1)[0], entry);
                }
                let body = "";
                res.setEncoding("utf8");
                res.on("data", (chunk) => { body += chunk; });
                res.on("end", () => resolve({ status: res.statusCode, location: res.headers.location, body }));
                res.on("error", reject);
            });
            req.on("timeout", () => req.destroy(new Error("Local HTTP request timed out")));
            req.on("error", reject);
            req.end(options.body);
        });
    }
}

function form(values) {
    return new URLSearchParams(values).toString();
}

function userFixture() {
    return require(path.join(root, "test", "e2e", "fixtures", "users", "user.json"));
}

function runMain(main) {
    main().then(() => {
        if (process.exitCode === undefined) process.exitCode = 0;
    }, (error) => {
        process.stderr.write(`FAIL ${error && error.message ? error.message : error}\n`);
        process.exitCode = 1;
    });
}

module.exports = {
    appModule,
    assertAlive,
    assertPortFree,
    form,
    groupMembers,
    HttpClient,
    isGone,
    killGroup,
    note,
    pass,
    portState,
    root,
    runMain,
    scratchDir,
    sleep,
    startInSession,
    userFixture,
    waitFor,
};
