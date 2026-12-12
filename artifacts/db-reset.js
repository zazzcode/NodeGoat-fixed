#!/usr/bin/env nodejs

"use strict";

// This script initializes the database. You can set the environment variable
// before running it (default: development). ie:
// NODE_ENV=production node artifacts/db-reset.js

const { MongoClient } = require("mongodb");
const { db } = require("../config/config");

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

async function resetDatabase() {
    const client = new MongoClient(db);
    try {
        await client.connect();
        const database = client.db();
        const collections = ["users", "allocations", "contributions", "memos", "counters"];
        await Promise.all(collections.map(async name => {
            try {
                await database.dropCollection(name);
            } catch (err) {
                // MongoDB reports NamespaceNotFound when a collection has never been created.
                if (err.code !== 26) throw err;
            }
        }));

        await database.collection("counters").insertOne({ _id: "userId", seq: 3 });
        await database.collection("users").insertMany(USERS_TO_INSERT);
        const allocations = USERS_TO_INSERT.map(user => {
            const stocks = Math.floor((Math.random() * 40) + 1);
            const funds = Math.floor((Math.random() * 40) + 1);
            return { userId: user._id, stocks, funds, bonds: 100 - stocks - funds };
        });
        await database.collection("allocations").insertMany(allocations);
        console.log("Database reset performed successfully");
    } finally {
        await client.close();
    }
}

resetDatabase().catch(err => {
    console.error("Database reset failed", err.message);
    process.exitCode = 1;
});
