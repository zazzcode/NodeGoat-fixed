"use strict";

const assert = require("node:assert/strict");
const { execFile } = require("node:child_process");
const { randomUUID } = require("node:crypto");
const { createRequire } = require("node:module");
const path = require("node:path");
const { test } = require("node:test");
const { promisify } = require("node:util");

const project = process.env.NODEGOAT_TEST_SOURCE || path.resolve(__dirname, "../..");
const fromProject = createRequire(path.join(project, "package.json"));
const { MongoClient } = fromProject("mongodb");
const { AllocationsDAO } = fromProject("./app/data/allocations-dao");
const { BenefitsDAO } = fromProject("./app/data/benefits-dao");
const { ContributionsDAO } = fromProject("./app/data/contributions-dao");
const { MemosDAO } = fromProject("./app/data/memos-dao");
const { ProfileDAO } = fromProject("./app/data/profile-dao");
const { UserDAO } = fromProject("./app/data/user-dao");

test("MongoDB DAOs preserve application reads, writes, and ordinary errors", { timeout: 20000 }, async t => {
    const endpoint = process.env.NODEGOAT_TEST_MONGODB;
    assert.match(endpoint || "", /^mongodb:\/\/127\.0\.0\.1:[0-9]+\/?$/,
        "Set NODEGOAT_TEST_MONGODB to a disposable loopback MongoDB server");
    const databaseName = "nodegoat_test_" + randomUUID().replaceAll("-", "");
    const uri = endpoint.replace(/\/$/, "") + "/" + databaseName;
    const major = Number(fromProject("mongodb/package.json").version.split(".")[0]);
    let client;
    let database;
    if (major < 4) {
        database = await promisify(MongoClient.connect.bind(MongoClient))(uri);
        client = database;
    } else {
        client = new MongoClient(uri);
        await client.connect();
        database = client.db();
    }
    t.after(async () => {
        try {
            await database.dropDatabase();
        } finally {
            await client.close();
        }
    });

    const seed = promisify(execFile);
    const login = new UserDAO(database);
    const allocate = new AllocationsDAO(database);
    const benefits = new BenefitsDAO(database);
    const contributions = new ContributionsDAO(database);
    const memos = new MemosDAO(database);
    const profile = new ProfileDAO(database);
    const call = (dao, name, ...args) => promisify(dao[name].bind(dao))(...args);
    const account = { userName: "dao-fixture", firstName: "Fixture", lastName: "Reader" };
    let userId;

    await t.test("seed creates users, allocations and the user counter", async () => {
        const { stdout } = await seed(process.execPath, [path.join(project, "artifacts/db-reset.js")], {
            env: { ...process.env, NODE_ENV: "test", MONGODB_URI: uri },
            timeout: 10000
        });
        assert.match(stdout, /Database reset performed successfully/);
        assert.equal((await database.collection("users").find({}).toArray()).length, 3);
        assert.equal((await database.collection("allocations").find({}).toArray()).length, 3);
        assert.equal((await database.collection("counters").findOne({ _id: "userId" })).seq, 3);
    });

    await t.test("signup assigns the next identifier and validates its login", async () => {
        const newUser = await call(login, "addUser", account.userName, account.firstName, account.lastName,
            "sample-password", "sample@example.test");
        userId = newUser._id;
        assert.equal(userId, 4);
        assert.equal((await call(login, "validateLogin", account.userName, "sample-password"))._id, userId);
        await assert.rejects(call(login, "validateLogin", account.userName, "wrong"), { invalidPassword: true });
    });

    await t.test("allocations query returns its owner and reports missing allocations", async () => {
        const results = await call(allocate, "getByUserIdAndThreshold", 2, undefined);
        assert.equal(results.length, 1);
        assert.equal(results[0].userId, 2);
        assert.equal(results[0].stocks + results[0].funds + results[0].bonds, 100);
        await assert.rejects(call(allocate, "getByUserIdAndThreshold", userId, undefined), /No allocations found/);
    });

    if (major >= 4) {
        await t.test("an allocation update invokes its callback once with the stored record", async () => {
            const results = [];
            await new Promise((resolve, reject) => {
                allocate.update(userId, 20, 30, 50, (err, result) => {
                    if (err) return reject(err);
                    results.push(result);
                    setImmediate(resolve);
                });
            });
            assert.equal(results.length, 1);
            assert.equal(results[0].userName, account.userName);
            assert.equal((await database.collection("allocations").findOne({ userId })).bonds, 50);
        });
    }

    await t.test("contributions return defaults and preserve the stored change", async () => {
        assert.equal((await call(contributions, "getByUserId", userId)).preTax, 2);
        await call(contributions, "update", userId, 10, 5, 4);
        const updated = await call(contributions, "getByUserId", userId);
        assert.equal(updated.preTax, 10);
        assert.equal(updated.afterTax, 5);
        assert.equal(updated.roth, 4);
    });

    await t.test("profile and benefits update only their intended fields", async () => {
        await call(profile, "updateUser", userId, "Updated", undefined, undefined, undefined,
            undefined, undefined, undefined);
        await call(benefits, "updateBenefits", userId, "2027-01-01");
        const record = await call(profile, "getByUserId", userId);
        assert.equal(record.firstName, "Updated");
        assert.equal(record.lastName, account.lastName);
        assert.equal(record.benefitStartDate, "2027-01-01");
        const recipients = await call(benefits, "getAllNonAdminUsers");
        assert.ok(recipients.some(user => user._id === userId));
        assert.ok(recipients.every(user => !user.isAdmin));
    });

    await t.test("memos persist ordinary text and reload it", async () => {
        await call(memos, "insert", "fixture memo");
        const rows = await call(memos, "getAllMemos");
        assert.equal(rows.length, 1);
        assert.equal(rows[0].memo, "fixture memo");
    });
});
