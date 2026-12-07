#!/usr/bin/env nodejs

"use strict";

// This script initializes the database. You can set the environment variable
// before running it (default: development). ie:
// NODE_ENV=production node artifacts/db-reset.js

const { MongoClient } = require("mongodb");

const USERS_TO_INSERT = [
    {
        "_id": 1,
        "userName": "admin",
        "firstName": "Node Goat",
        "lastName": "Admin",
        "password": "Admin_123",
        //"password" : "$2a$10$8Zo/1e8KM8QzqOKqbDlYlONBOzukWXrM.IiyzqHRYDXqwB3gzDsba", // Admin_123
        "isAdmin": true
    }, {
        "_id": 2,
        "userName": "user1",
        "firstName": "John",
        "lastName": "Doe",
        "benefitStartDate": "2030-01-10",
        "password": "User1_123"
        // "password" : "$2a$10$RNFhiNmt2TTpVO9cqZElb.LQM9e1mzDoggEHufLjAnAKImc6FNE86",// User1_123
    }, {
        "_id": 3,
        "userName": "user2",
        "firstName": "Will",
        "lastName": "Smith",
        "benefitStartDate": "2025-11-30",
        "password": "User2_123"
        //"password" : "$2a$10$Tlx2cNv15M0Aia7wyItjsepeA8Y6PyBYaNdQqvpxkIUlcONf1ZHyq", // User2_123
    }];

// Config loading is synchronous and logs the full configuration by default.
function loadDatabaseUrl() {
    const originalLog = console.log;
    try {
        console.log = () => {};
        return require("../config/config").db;
    } finally {
        console.log = originalLog;
    }
}

function runOperation(operation) {
    return new Promise((resolve, reject) => {
        operation((error, result) => {
            if (error) {
                reject(error);
            } else {
                resolve(result);
            }
        });
    });
}

async function resetDatabase() {
    const database = await runOperation(done => MongoClient.connect(loadDatabaseUrl(), done));
    try {
        const collectionNames = ["users", "allocations", "contributions", "memos", "counters"];
        for (const name of collectionNames) {
            try {
                await runOperation(done => database.dropCollection(name, done));
            } catch (error) {
                // MongoDB code 26 means the namespace is already absent.
                if (error.code !== 26) {
                    throw error;
                }
            }
        }

        await runOperation(done => database.collection("counters").insert({ _id: "userId", seq: 3 }, done));
        const inserted = await runOperation(done => database.collection("users").insertMany(USERS_TO_INSERT, done));
        const allocations = inserted.ops.map(user => {
            const stocks = Math.floor((Math.random() * 40) + 1);
            const funds = Math.floor((Math.random() * 40) + 1);
            return { userId: user._id, stocks, funds, bonds: 100 - (stocks + funds) };
        });
        await runOperation(done => database.collection("allocations").insertMany(allocations, done));
    } finally {
        await runOperation(done => database.close(false, done));
    }
}

resetDatabase().then(() => {
    console.log("Database reset performed successfully");
}, () => {
    console.error("Database reset failed");
    process.exitCode = 1;
});
