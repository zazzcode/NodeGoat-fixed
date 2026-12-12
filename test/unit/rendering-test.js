/* global describe, it */
"use strict";

const assert = require("node:assert/strict");
const nunjucks = require("nunjucks");
const ProfileHandler = require("../../app/routes/profile");
const views = new nunjucks.Environment(new nunjucks.FileSystemLoader("app/views"), { autoescape: true });

describe("template rendering", () => {
    it("escapes a stored profile website exactly once", done => {
        const website = "https://example.test/?a=1&b=2";
        const users = { findOne: () => Promise.resolve({ website }) };
        const handler = new ProfileHandler({ collection: () => users });
        const render = (name, model) => {
            try {
                const html = views.render(name + ".html", model);
                assert.ok(html.includes(`name="website" value="https://example.test/?a=1&amp;b=2"`));
                done();
            } catch (err) {
                done(err);
            }
        };
        handler.displayProfile({ session: { userId: 1 } }, { render }, done);
    });

    ["login", "signup", "layout", "tutorial/layout"].forEach(name => {
        it("loads the live reload client only in development on " + name, () => {
            const dev = views.render(name + ".html", require("../../config/env/development"));
            assert.match(dev, /<script>[^<]*35729\/livereload\.js/);
            const ordinary = views.render(name + ".html", { environmentalScripts: [] });
            assert.doesNotMatch(ordinary, /livereload\.js/);
        });
    });
});
