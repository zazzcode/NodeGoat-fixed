"use strict";

// readiness: the app's installed MongoDB driver connects to the disposable database and `ping` returns ok.
// Retries connect (connectTimeoutMS 2000) + ping until ok === 1, bounded at 30 s in total.

const { appModule, note, pass, runMain, sleep } = require("./lib");

const BOUND_MS = 30000;
const { MongoClient } = appModule("mongodb");

function attempt(uri) {
    return new Promise((resolve, reject) => {
        MongoClient.connect(uri, { connectTimeoutMS: 2000, socketTimeoutMS: 2000 }, (error, db) => {
            if (error) return reject(error);
            db.command({ ping: 1 }, (pingError, result) => {
                db.close();
                if (pingError) return reject(pingError);
                return resolve(result);
            });
        });
    });
}

async function main() {
    const uri = process.env.MONGODB_URI;
    const deadline = Date.now() + BOUND_MS;
    let tries = 0;
    let lastError = null;
    while (Date.now() < deadline) {
        tries += 1;
        try {
            const result = await attempt(uri);
            if (result && result.ok === 1) {
                pass(`MongoDB driver connected and ping ok=1 after ${tries} attempt(s)`);
                return;
            }
            lastError = new Error(`ping returned ${JSON.stringify(result)}`);
        } catch (error) {
            lastError = error;
        }
        await sleep(1000);
    }
    note(`attempts: ${tries}`);
    throw new Error(`MongoDB not ready within ${BOUND_MS} ms; last error: ${lastError && lastError.message}`);
}

runMain(main);
