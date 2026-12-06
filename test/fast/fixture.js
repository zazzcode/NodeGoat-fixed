"use strict";

// fixture: reads the seeded data back through the app's installed MongoDB driver (2.x callback API or >= 4
// promise API, chosen by its installed major version).
// (1) MONGODB_URI is the disposable URI given to run.sh and the app config resolves to it;
// (2) users sorted by _id are exactly admin, user1, user2; (3) counters userId seq is 3;
// (4) allocations has exactly 3 documents, userId 1, 2, 3.

const assert = require("assert");
const path = require("path");
const { mongoDriver, note, pass, root, runMain } = require("./lib");

const driver = mongoDriver();

async function main() {
    const uri = process.env.MONGODB_URI;
    assert.ok(process.env.WT1_DISPOSABLE_URI, "run.sh must export WT1_DISPOSABLE_URI");
    assert.strictEqual(uri, process.env.WT1_DISPOSABLE_URI);
    const config = require(path.join(root, "config", "config.js"));
    assert.strictEqual(config.db, process.env.WT1_DISPOSABLE_URI);
    pass("MONGODB_URI is the disposable URI and the app config resolves to it");

    note(`mongodb driver ${driver.version} (${driver.major >= 4 ? "promise" : "callback"} API)`);
    const conn = await driver.connect(uri, { connectTimeoutMS: 2000, socketTimeoutMS: 5000 });
    const db = conn.db;
    try {
        const users = await driver.toArray(db.collection("users").find({}).sort({ _id: 1 }));
        assert.deepStrictEqual(users.map((user) => user.userName), ["admin", "user1", "user2"]);
        pass("users are exactly admin, user1, user2");

        const counter = await driver.toArray(db.collection("counters").find({ _id: "userId" }));
        assert.strictEqual(counter.length, 1, "exactly one userId counter");
        assert.strictEqual(counter[0].seq, 3);
        pass("counter userId seq is 3");

        const allocations = await driver.toArray(db.collection("allocations").find({}).sort({ userId: 1 }));
        assert.deepStrictEqual(allocations.map((allocation) => allocation.userId), [1, 2, 3]);
        pass("exactly 3 allocations for userId 1, 2, 3");
    } finally {
        await conn.close();
    }
}

runMain(main);
