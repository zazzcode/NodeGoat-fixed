"use strict";

const assert = require("node:assert/strict");
const { spawn, spawnSync } = require("node:child_process");
const { once } = require("node:events");
const fs = require("node:fs");
const { createRequire } = require("node:module");
const { createServer } = require("node:net");
const os = require("node:os");
const path = require("node:path");
const { setTimeout: wait } = require("node:timers/promises");
const { test } = require("node:test");

const repo = path.join(__dirname, "../..");
const gruntfile = path.join(repo, "Gruntfile.js");
const grunt = require.resolve("grunt-cli/bin/grunt");

function fixture(t) {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "nodegoat-tools-"));
    t.after(() => fs.rmSync(root, { recursive: true, force: true }));
    fs.symlinkSync(path.join(repo, "node_modules"), path.join(root, "node_modules"), "junction");
    for (const file of [".jshintrc", ".jshintignore", "package.json"]) {
        fs.copyFileSync(path.join(repo, file), path.join(root, file));
    }
    return root;
}

function write(root, file, source) {
    const target = path.join(root, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, source);
}

function gruntArgs(root, ...tasks) {
    return [grunt, "--gruntfile", gruntfile, "--base", root, "--no-color", ...tasks];
}

function backgroundTask(t, root, ...tasks) {
    const child = spawn(process.execPath, gruntArgs(root, ...tasks));
    let output = "";
    child.stdout.on("data", data => output += data);
    child.stderr.on("data", data => output += data);
    t.after(() => {
        if (child.exitCode === null && child.signalCode === null) {
            const closed = once(child, "close");
            child.kill();
            return closed;
        }
    });
    return () => output;
}

test("the JSHint CLI glob dependency selects ordinary project JavaScript", t => {
    const root = fixture(t);
    write(root, "app/routes/one.js", '"use strict";\n');
    write(root, "app/routes/nested/two.js", '"use strict";\n');
    write(root, "app/routes/nested/ignored.txt", "ignored");
    const cli = createRequire(require.resolve("jshint"))("cli");
    cli.enable("glob");
    const expected = ["app/routes/nested/two.js", "app/routes/one.js"];
    for (const pattern of ["app/routes/**/*.js", "app/routes/{one,nested/two}.js"]) {
        assert.deepEqual(cli.glob.sync(pattern, { cwd: root }).sort(), expected);
    }
});

test("precommit formats the selected languages and then reports lint failure", t => {
    const root = fixture(t);
    write(root, "app/routes/ordinary.js", '"use strict";\nfunction greet(){return "Hello";}\n');
    write(root, "app/views/ordinary.html", "<section><p>Hello</p></section>");
    write(root, "app/assets/css/ordinary.css", "p{color:blue}");
    write(root, "app/assets/vendor/ordinary.js", "notFormatted()");
    const clean = spawnSync(process.execPath, gruntArgs(root, "precommit"), { encoding: "utf8" });
    assert.equal(clean.status, 0, clean.stdout + clean.stderr);
    assert.match(fs.readFileSync(path.join(root, "app/routes/ordinary.js"), "utf8"), /function greet\(\) \{/);
    assert.match(fs.readFileSync(path.join(root, "app/views/ordinary.html"), "utf8"), /\n\s{4}<p>Hello/);
    assert.match(fs.readFileSync(path.join(root, "app/assets/css/ordinary.css"), "utf8"), /\n\s{4}color: blue/);
    assert.equal(fs.readFileSync(path.join(root, "app/assets/vendor/ordinary.js"), "utf8"), "notFormatted()");

    write(root, "test/e2e/ordinary.js", '"use strict";\ncy.get("main");\n');
    const e2e = spawnSync(process.execPath, gruntArgs(root, "jshint"), { encoding: "utf8" });
    assert.equal(e2e.status, 0, e2e.stdout + e2e.stderr);
    write(root, "config/ordinary.js", '"use strict";\nfunction same(value) { return value == unknownName; }\n');
    const invalid = spawnSync(process.execPath, gruntArgs(root, "precommit"), { encoding: "utf8" });
    assert.equal(invalid.status, 3, invalid.stdout + invalid.stderr);
    assert.match(invalid.stdout + invalid.stderr, /unknownName.*not defined/);
    assert.match(invalid.stdout + invalid.stderr, /Expected '===' and instead saw '=='/);
});

async function until(predicate, description) {
    const deadline = Date.now() + 5000;
    while (!predicate()) {
        assert.ok(Date.now() < deadline, description);
        await wait(30);
    }
}

test("watch reloads app JavaScript, templates and CSS and lints support JavaScript", { timeout: 20000 }, async t => {
    const root = fixture(t);
    write(root, "app/routes/ordinary.js", '"use strict";\n');
    write(root, "test/ordinary.js", '"use strict";\n');
    write(root, "app/views/ordinary.html", "<p>Hello</p>");
    write(root, "app/assets/css/ordinary.css", "p { color: blue; }");
    write(root, "app/assets/vendor/ordinary.js", "ignored()");
    const reservation = createServer().listen(0, "127.0.0.1");
    await once(reservation, "listening");
    const { port } = reservation.address();
    await new Promise(resolve => reservation.close(resolve));

    const output = backgroundTask(t, root, "watch", "--livereload-port=" + port);
    await until(() => output().includes("Waiting for file changes"), "watch did not announce readiness");
    const script = await fetch("http://127.0.0.1:" + port + "/livereload.js");
    assert.equal(script.status, 200);
    assert.match(await script.text(), /LiveReload/);

    const socket = new WebSocket("ws://127.0.0.1:" + port + "/livereload");
    t.after(() => socket.close());
    const messages = [];
    socket.addEventListener("message", message => messages.push(JSON.parse(message.data)));
    await once(socket, "open");
    socket.send(JSON.stringify({ command: "hello", protocols: ["http://livereload.com/protocols/official-7"] }));
    await until(() => messages.some(message => message.command === "hello"), "LiveReload handshake failed");

    for (const [file, contents] of [
        ["app/routes/ordinary.js", '"use strict";\nunknownName();\n'],
        ["app/views/ordinary.html", "<p>Welcome</p>"],
        ["app/assets/css/ordinary.css", "p { color: red; }"]
    ]) {
        write(root, file, contents);
        await until(() => messages.some(message => message.command === "reload" && message.path.endsWith(file)),
            "No reload for " + file);
    }
    assert.match(output(), /unknownName.*not defined/);
    messages.length = 0;
    write(root, "test/ordinary.js", '"use strict";\nsupportName();\n');
    write(root, "app/assets/vendor/ordinary.js", "stillIgnored()");
    await until(() => output().includes("supportName"), "support JavaScript was not linted");
    await wait(250);
    assert.deepEqual(messages, []);
    assert.doesNotMatch(output(), /stillIgnored/);
});

test("Grunt Nodemon starts the application and restarts after a JavaScript edit", { timeout: 15000 }, async t => {
    const root = fixture(t);
    write(root, "server.js", '"use strict";\nconsole.log("first start");\n');
    const output = backgroundTask(t, root, "nodemon");
    await until(() => output().includes("first start"), "Nodemon did not start the local fixture");
    write(root, "ordinary.txt", "no restart");
    await wait(300);
    assert.equal(output().match(/first start/g).length, 1);
    write(root, "server.js", '"use strict";\nconsole.log("second start");\n');
    await until(() => output().includes("second start"), "Nodemon did not restart after a JavaScript edit");
});

test("the formatter honors EditorConfig brace and nested directory patterns", t => {
    const root = fixture(t);
    const manifest = require.resolve("js-beautify/package.json");
    const formatter = path.join(path.dirname(manifest), "js/bin/js-beautify.js");
    const source = "if(true){work();}";
    write(root, ".editorconfig", "root = true\n[*.js]\nindent_size = 2\n[{app,test}/**.js]\nindent_size = 6\n");
    write(root, "app/routes/ordinary.js", source);
    const format = (...args) => spawnSync(process.execPath, [formatter, ...args], { cwd: root, encoding: "utf8" });
    const selected = format("--editorconfig", "app/routes/ordinary.js");
    assert.equal(selected.status, 0, selected.stderr);
    assert.equal(selected.stdout.trimEnd(), "if (true) {\n      work();\n}");
    const defaults = format("app/routes/ordinary.js");
    assert.equal(defaults.status, 0, defaults.stderr);
    assert.equal(defaults.stdout.trimEnd(), "if (true) {\n    work();\n}");
    assert.notEqual(format("--editorconfig", "missing.js").status, 0);
});
