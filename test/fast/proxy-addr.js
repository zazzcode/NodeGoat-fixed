"use strict";

// proxy-addr: Express req.ip / req.ips through the installed proxy-addr.
// server.js never sets "trust proxy" and app/ never reads req.ip / req.ips, and the app exports no Express
// instance, so this builds a standalone app from <checkout>/node_modules/express, bound to 127.0.0.1 only.

const assert = require("assert");
const fs = require("fs");
const http = require("http");
const path = require("path");
const { HttpClient, appModule, pass, root, runMain } = require("./lib");

const FORWARDED = "203.0.113.5, 198.51.100.7";
const CASES = [
    { name: "default trust", trust: undefined, header: FORWARDED, ip: "127.0.0.1", ips: [] },
    { name: "trust loopback", trust: "loopback", header: FORWARDED, ip: "198.51.100.7", ips: ["198.51.100.7"] },
    {
        name: "trust loopback, 198.51.100.7",
        trust: "loopback, 198.51.100.7",
        header: FORWARDED,
        ip: "203.0.113.5",
        ips: ["203.0.113.5", "198.51.100.7"],
    },
    { name: "trust loopback without header", trust: "loopback", header: undefined, ip: "127.0.0.1", ips: [] },
];

function listFiles(dir) {
    return fs.readdirSync(dir, { withFileTypes: true }).reduce((files, entry) => {
        const full = path.join(dir, entry.name);
        return files.concat(entry.isDirectory() ? listFiles(full) : [full]);
    }, []);
}

function assertAppNeverSetsTrustProxy() {
    const files = [path.join(root, "server.js")].concat(listFiles(path.join(root, "app"))
        .filter((file) => file.endsWith(".js") && !file.includes(`${path.sep}vendor${path.sep}`)));
    for (const file of files) {
        assert.ok(!/trust proxy/.test(fs.readFileSync(file, "utf8")), `${file} sets "trust proxy"`);
    }
    pass(`server.js and app/ never set "trust proxy" (${files.length} files), so the default case is the app's`);
}

function listen(server) {
    return new Promise((resolve, reject) => {
        server.once("error", reject);
        server.listen(0, "127.0.0.1", () => resolve(server.address().port));
    });
}

async function runCase(express, testCase) {
    const app = express();
    if (testCase.trust !== undefined) app.set("trust proxy", testCase.trust);
    app.get("/ip", (req, res) => res.json({ ip: req.ip, ips: req.ips }));
    const server = http.createServer(app);
    const port = await listen(server);
    try {
        const headers = testCase.header ? { "X-Forwarded-For": testCase.header } : {};
        const response = await new HttpClient(port).request("/ip", { headers });
        assert.strictEqual(response.status, 200);
        const body = JSON.parse(response.body);
        assert.deepStrictEqual(body, { ip: testCase.ip, ips: testCase.ips }, testCase.name);
        pass(`${testCase.name}: ip ${body.ip}, ips ${JSON.stringify(body.ips)}`);
    } finally {
        await new Promise((resolve) => server.close(resolve));
    }
}

async function main() {
    const expressDir = path.dirname(require.resolve(path.join(root, "node_modules", "express", "package.json")));
    const resolved = require.resolve("proxy-addr", { paths: [expressDir] });
    assert.strictEqual(resolved, path.join(root, "node_modules", "proxy-addr", "index.js"));
    const version = JSON.parse(fs.readFileSync(path.join(root, "node_modules", "proxy-addr", "package.json"))).version;
    const expressVersion = JSON.parse(fs.readFileSync(path.join(expressDir, "package.json"))).version;
    pass(`express ${expressVersion} resolves root node_modules/proxy-addr ${version}`);

    assertAppNeverSetsTrustProxy();
    const express = appModule("express");
    for (const testCase of CASES) {
        await runCase(express, testCase);
    }
}

runMain(main);
