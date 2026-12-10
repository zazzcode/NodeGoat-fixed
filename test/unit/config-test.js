/* global describe, it */
"use strict";

const assert = require("assert");
const path = require("path");

describe("configuration", () => {

    it("loads the settings of the test environment", () => {
        const config = require(path.resolve(__dirname, "../../config/config"));

        assert.strictEqual(config.port, 4000);
        assert.strictEqual(config.hostName, "localhost");
        assert.strictEqual(typeof config.db, "string");
        assert.strictEqual(config.zapApiFeedbackSpeed, 5000);
    });

    it("keeps the session and crypto settings the application reads", () => {
        const config = require(path.resolve(__dirname, "../../config/config"));

        assert.strictEqual(typeof config.cookieSecret, "string");
        assert.strictEqual(config.cryptoAlgo, "aes256");
    });
});
