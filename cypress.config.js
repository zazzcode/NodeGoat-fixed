"use strict";

const { execFile } = require("node:child_process");
const path = require("node:path");
const { promisify } = require("node:util");
const { defineConfig } = require("cypress");
const { port, hostName } = require("./config/env/all");

const run = promisify(execFile);

module.exports = defineConfig({
    blockHosts: "*:35729",
    fixturesFolder: "test/e2e/fixtures",
    screenshotsFolder: "test/e2e/screenshots",
    videosFolder: "test/e2e/videos",
    video: false,
    e2e: {
        baseUrl: `http://${hostName}:${port}`,
        specPattern: "test/e2e/integration/**/*_spec.js",
        supportFile: "test/e2e/support/index.js",
        setupNodeEvents(on) {
            on("task", {
                async resetDatabase() {
                    await run(process.execPath, [path.join(__dirname, "artifacts/db-reset.js")], {
                        env: { ...process.env, NODE_ENV: "test", ELECTRON_RUN_AS_NODE: "1" },
                        timeout: 15000
                    });
                    return null;
                }
            });
        }
    }
});
