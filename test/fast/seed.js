"use strict";

// seed: runs the unchanged artifacts/db-reset.js (NODE_ENV=test) and requires exit 0 within a 60 s bound.

const childProcess = require("child_process");
const path = require("path");
const { pass, root, runMain } = require("./lib");

const BOUND_MS = 60000;

function main() {
    return new Promise((resolve, reject) => {
        const child = childProcess.spawn(process.execPath, [path.join(root, "artifacts", "db-reset.js")], {
            cwd: root,
            env: Object.assign({}, process.env, { NODE_ENV: "test" }),
            stdio: "inherit",
        });
        const timer = setTimeout(() => {
            child.kill("SIGKILL");
            reject(new Error(`artifacts/db-reset.js did not finish within ${BOUND_MS} ms`));
        }, BOUND_MS);
        child.on("error", reject);
        child.on("exit", (code, signal) => {
            clearTimeout(timer);
            if (code === 0) {
                pass("artifacts/db-reset.js exited 0 with NODE_ENV=test");
                resolve();
            } else {
                reject(new Error(`artifacts/db-reset.js exited ${code === null ? signal : code}`));
            }
        });
    });
}

runMain(main);
