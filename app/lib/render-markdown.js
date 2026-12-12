"use strict";

const { marked } = require("marked");
const sanitizeHtml = require("sanitize-html");

const options = {
    allowedTags: [...sanitizeHtml.defaults.allowedTags, "img"],
    allowedAttributes: {
        ...sanitizeHtml.defaults.allowedAttributes,
        a: ["href", "title"],
        img: ["src", "alt", "title"],
        td: ["align"],
        th: ["align"]
    },
    allowedClasses: {
        code: ["language-*"]
    }
};

function renderMarkdown(text) {
    if (typeof text !== "string") return "";
    return sanitizeHtml(marked.parse(text), options);
}

module.exports = renderMarkdown;
