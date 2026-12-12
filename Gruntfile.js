"use strict";

var exec = require("child_process").exec;
var spawn = require("child_process").spawn;
var spawnSync = require("child_process").spawnSync;
var path = require("path");

var APP_JS_FILES = ["app/assets/js/**/*.js", "config/**/*.js", "app/data/**/*.js",
    "app/routes/**/*.js", "app/lib/**/*.js", "server.js"
];

var SUPPORT_JS_FILES = ["Gruntfile.js", "artifacts/**/*.js", "test/**/*.js"];

var JS_FILES = APP_JS_FILES.concat(SUPPORT_JS_FILES);
var VIEW_FILES = ["app/views/**"];
var CSS_FILES = ["app/assets/css/**"];
var WATCH_TARGETS = {
    js: { files: APP_JS_FILES, lint: true, reload: true },
    support: { files: SUPPORT_JS_FILES, lint: true },
    html: { files: VIEW_FILES, reload: true },
    css: { files: CSS_FILES, reload: true }
};


module.exports = function(grunt) {
    // Project Configuration
    grunt.initConfig({
        pkg: grunt.file.readJSON("package.json"),
        jsbeautifier: {
            files: JS_FILES.concat(VIEW_FILES, CSS_FILES),
            options: {
                html: {
                    "brace_style": "collapse",
                    "indent_char": " ",
                    "indent_scripts": "keep",
                    "indent_size": 4,
                    "max_preserve_newlines": 10,
                    "preserve_newlines": true,
                    unformatted: ["a", "sub", "sup", "b", "i", "u", "pre"],
                    "wrap_line_length": 0
                },
                css: {
                    "indent_char": " ",
                    "indent_size": 4
                },
                js: {
                    "brace_style": "collapse",
                    "break_chained_methods": false,
                    e4x: false,
                    "eval_code": false,
                    "indent_char": " ",
                    "indent_level": 0,
                    "indent_size": 4,
                    "indent_with_tabs": false,
                    "jslint_happy": false,
                    "keep_array_indentation": false,
                    "keep_function_indentation": false,
                    "max_preserve_newlines": 10,
                    "preserve_newlines": true,
                    "space_before_conditional": true,
                    "space_in_paren": false,
                    "unescape_strings": false,
                    "wrap_line_length": 0
                }
            }
        },
        concurrent: {
            tasks: ["nodemon", "watch"],
            options: {
                logConcurrentOutput: true
            }
        },
        mochaTest: {
            options: {
                reporter: "spec"
            },
            unit: {
                src: ["test/unit/*.js"],
            },
            security: {
                src: ["test/security/*.js"]
            }
        },
        env: {
            test: {
                NODE_ENV: "test"
            }
        },
    });

    // Load NPM tasks
    grunt.loadNpmTasks("grunt-mocha-test");
    grunt.loadNpmTasks("grunt-concurrent");


    grunt.registerTask("db-reset", "(Re)init the database.", function(arg) {
        var finalEnv = process.env.NODE_ENV || arg || "development";
        var done;

        done = this.async();
        var cmd = process.platform === "win32" ? "NODE_ENV=" + finalEnv + " & " : "NODE_ENV=" + finalEnv + " ";

        exec(
            cmd + "node artifacts/db-reset.js",
            function(err, stdout, stderr) {
                if (err) {
                    grunt.log.error("db-reset:");
                    grunt.log.error(err);
                    grunt.log.error(stderr);
                } else {
                    grunt.log.ok(stdout);
                }
                done();
            }
        );
    });

    function lintSelectedFiles() {
        var files = grunt.file.expand({ filter: "isFile" }, JS_FILES);
        if (files.length === 0) {
            grunt.log.error("No JavaScript files matched the lint configuration.");
            return false;
        }
        var lint = spawnSync(process.execPath, [require.resolve("jshint/bin/jshint")].concat(files), {
            stdio: "inherit"
        });
        if (lint.error) {
            grunt.log.error(lint.error.message);
        }
        return lint.status === 0;
    }

    grunt.registerTask("jshint", "Lint JavaScript with the project configuration.", function() {
        if (!lintSelectedFiles()) {
            grunt.fail.fatal("JSHint failed.", 3);
        }
    });

    grunt.registerTask("jsbeautifier", "Format the selected JavaScript, HTML and CSS files.", function() {
        var beautify = require("js-beautify");
        var config = grunt.config.get("jsbeautifier");
        var extensions = { ".js": "js", ".json": "js", ".es6": "js", ".css": "css", ".html": "html" };
        grunt.file.expand({ filter: "isFile" }, config.files).forEach(function(file) {
            var type = extensions[path.extname(file)];
            if (!type) {
                grunt.log.warn("Cannot beautify " + file + " (only JS, CSS and HTML are supported).");
                return;
            }
            var original = grunt.file.read(file);
            var formatted = beautify[type](original, config.options[type]);
            if (type === "js" && !/[\n\r\u2028\u2029]$/.test(formatted)) {
                formatted += "\n";
            }
            if (original !== formatted) {
                grunt.file.write(file, formatted);
                grunt.verbose.writeln("Formatted " + file);
            }
        });
    });

    grunt.registerMultiTask("env", "Set environment variables for the next task.", function() {
        Object.assign(process.env, this.data);
    });

    grunt.registerTask("nodemon", "Run the application and restart it when code changes.", function() {
        var done = this.async();
        require("nodemon")({ script: "server.js" }).on("quit", function() {
            done();
        }).on("error", function(error) {
            grunt.fail.fatal(error.message);
        });
    });

    grunt.registerTask("watch", "Lint and reload when project files change.", function(target) {
        this.async();
        var port = Number(grunt.option("livereload-port") || 35729);
        if (!Number.isInteger(port) || port < 1 || port > 65535) {
            grunt.fail.fatal("LiveReload requires a port between 1 and 65535.");
        }
        if (target && !Object.hasOwn(WATCH_TARGETS, target)) {
            grunt.fail.fatal("Unknown watch target: " + target);
        }
        var targets = target ? [WATCH_TARGETS[target]] : Object.values(WATCH_TARGETS);
        var roots = targets.flatMap(item => item.files.map(pattern => pattern.split("/**")[0]));
        var watcher = require("chokidar").watch(roots, { ignoreInitial: true, followSymlinks: false });
        var pending = new Set();
        var timer;
        var reload = targets.some(item => item.reload) && require("tiny-lr")({
            errorListener: error => grunt.fail.fatal(error.message)
        });

        function matches(file, patterns) {
            return patterns.some(pattern => path.posix.matchesGlob(file, pattern));
        }

        function reportChanges() {
            var changed = Array.from(pending);
            pending.clear();
            if (targets.some(item => item.lint && changed.some(file => matches(file, item.files)))) {
                lintSelectedFiles();
            }
            var reloadFiles = changed.filter(file => targets.some(item => item.reload && matches(file, item.files)));
            if (reloadFiles.length > 0) {
                reload.notifyClients(reloadFiles);
            }
        }

        watcher.on("error", error => grunt.fail.fatal(error.message));
        watcher.on("all", function(event, file) {
            var normalized = file.split(path.sep).join("/");
            if (["add", "change", "unlink"].includes(event) &&
                targets.some(item => matches(normalized, item.files))) {
                pending.add(normalized);
                clearTimeout(timer);
                timer = setTimeout(reportChanges, 150);
            }
        });
        watcher.once("ready", function() {
            function ready() {
                grunt.log.writeln("Waiting for file changes");
            }
            if (reload) {
                reload.listen(port, "127.0.0.1", ready);
            } else {
                ready();
            }
        });
    });

    // Code Validation, beautification task(s).
    grunt.registerTask("precommit", ["jsbeautifier", "jshint"]);

    // Test task.
    grunt.registerTask("test", ["env:test", "mochaTest:unit"]);

    grunt.registerTask("retire", "Audit locked npm dependencies.", function() {
        var done = this.async();
        var windows = process.platform === "win32";
        var child;
        child = spawn(windows ? "npm.cmd" : "npm", ["audit", "--audit-level=low"], {
            shell: windows,
            stdio: "inherit"
        });
        child.once("error", err => grunt.log.error(err.message));
        child.once("close", status => done(status === 0));
    });

    grunt.registerTask("check-security-browser", "Check the browser prerequisite.", function() {
        try {
            require.resolve("chromedriver");
        } catch (err) {
            grunt.fail.fatal("The security suite requires chromedriver in the test environment.");
        }
    });

    grunt.registerTask("testsecurity", ["env:test", "check-security-browser", "mochaTest:security"]);

    // start server.
    grunt.registerTask("run", ["precommit", "concurrent"]);

    // Default task(s).
    grunt.registerTask("default", ["precommit", "concurrent"]);
};
