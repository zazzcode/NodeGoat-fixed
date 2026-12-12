/* global describe, it */
"use strict";

const assert = require("node:assert/strict");
const renderMarkdown = require("../../app/lib/render-markdown");

describe("memo Markdown", () => {
    it("retains formatted paragraphs, safe links and image alternatives", () => {
        const memo = "**Important** and [documentation](https://example.test/docs)." +
            "\n\n![Note](/images/note.png)";
        const html = renderMarkdown(memo);
        assert.match(html, /<strong>Important<\/strong>/);
        assert.match(html, /href="https:\/\/example.test\/docs"/);
        assert.match(html, /<img src="\/images\/note.png" alt="Note"/);
    });

    it("treats fenced examples as text and drops attributes outside the allowlist", () => {
        const html = renderMarkdown("~~~text\n<Note>\n~~~\n\n<span data-label=\"draft\">Example</span>");
        assert.match(html, /&lt;Note&gt;/);
        assert.match(html, /<span>Example<\/span>/);
        assert.doesNotMatch(html, /data-label/);
    });

    it("handles absent or non-text memo content", () => {
        assert.equal(renderMarkdown(undefined), "");
        assert.equal(renderMarkdown({}), "");
    });
});
