"use strict";

// render: server-side template rendering through the app's registered `.html` view engine.
// Development pass: `node server.js` with NODE_ENV=development (the only env whose environmentalScripts is non-empty),
// signed out, as user1 and as admin. Every page must render 200 with its title text, the admin vs user navigation,
// the environmentalScripts <script> emitted raw, and a profile first name echoed raw (autoescape off: the app's
// intentional XSS teaching points depend on it). Production pass: NODE_ENV=production (Express "view cache" on),
// /login and /tutorial/a1 twice each. Expected strings were derived on the original Swig tree and must stay identical.
// No assertion reads the HTML comment at app/views/layout.html:95.

const assert = require("assert");
const path = require("path");
const {
    HttpClient, assertAlive, assertPortFree, form, groupMembers, killGroup, note, pass, portState, root, runMain,
    scratchDir, startInSession, userFixture, waitFor,
} = require("./lib");

const PORT = Number(process.env.WT1_RENDER_PORT || 4102);
const READY_MS = 30000;
const STOP_MS = 10000;

const RAW_SCRIPT = "<script>document.write(\"<script src='http://\"";
const ESCAPED_SCRIPT = "&lt;script&gt;document.write";
const DASHBOARD_LINK = "id=\"dashboard-menu-link\"";
const BENEFITS_LINK = "id=\"benefits-menu-link\"";
const DROPDOWN_PROFILE = "<a href=\"/profile\"><i class=\"fa fa-user\"></i> Profile</a>";
const XSS = "<script>x</script>";

// Block titles exactly as in each tutorial template (some keep a trailing space). tutorial/layout.html emits
// `<h1>{% block title %}` followed by a newline and the subtitle line.
const TUTORIAL_TITLES = {
    a1: "A1 - Injection ",
    a2: "A2-Broken Authentication and Session Management ",
    a3: "A3-Cross-Site Scripting (XSS)",
    a4: "A4-Insecure Direct Object References",
    a5: "A5-Security Misconfiguration",
    a6: "A6-Sensitive Data Exposure",
    a7: "A7-Missing Function Level Access Control",
    a8: "A8-Cross-Site Request Forgery (CSRF) ",
    a9: "A9-Using Components with Known Vulnerabilities",
    a10: "A10-Unvalidated Redirects and Forwards",
    redos: "ReDoS Regular Expressions DoS",
    ssrf: "Server-Side Request Forgery (SSRF)",
};

// Pages that extend app/views/layout.html, with the breadcrumb title (layout.html:97).
const USER_PAGES = [
    ["/dashboard", "Dashboard"],
    ["/profile", "My Profile"],
    ["/contributions", "Contributions"],
    ["/allocations/2", "Allocations"],
    ["/memos", "Memos"],
    ["/research", "Research"],
];

function breadcrumb(title) {
    return `<li class="active"><i class="fa"></i> ${title}</li>`;
}

function credentials(name) {
    if (name === "user") return userFixture();
    return require(path.join(root, "test", "e2e", "fixtures", "users", `${name}.json`));
}

function has(body, text, label) {
    assert.ok(body.includes(text), `${label}: body must contain ${JSON.stringify(text)}`);
}

function lacks(body, text, label) {
    assert.ok(!body.includes(text), `${label}: body must not contain ${JSON.stringify(text)}`);
}

// Raw-script failures are collected rather than thrown, so one run also reaches and reports the later
// assertions (for example the profile echo) when output escaping changes. Any collected failure fails the check.
const scriptFailures = [];

function assertRawScripts(body, label) {
    try {
        has(body, RAW_SCRIPT, label);
        lacks(body, ESCAPED_SCRIPT, label);
    } catch (error) {
        scriptFailures.push(error.message);
        process.stdout.write(`FAIL ${error.message}\n`);
    }
}

async function get(client, child, route, label) {
    assertAlive(child, label);
    const res = await client.request(route);
    assert.strictEqual(res.status, 200, `${label}: GET ${route} status ${res.status}`);
    return res.body;
}

async function signIn(client, child, who, expectedLocation) {
    const fixture = credentials(who);
    assertAlive(child, `sign in ${fixture.user}`);
    const res = await client.request("/login", {
        method: "POST",
        body: form({ userName: fixture.user, password: fixture.pass }),
    });
    assert.strictEqual(res.status, 302, `${fixture.user} sign-in status ${res.status}`);
    assert.strictEqual(res.location, expectedLocation, `${fixture.user} sign-in location`);
    pass(`${fixture.user} signs in with 302 to ${expectedLocation}`);
}

async function developmentPass(child) {
    const anon = new HttpClient(PORT);

    const login = await get(anon, child, "/login", "/login");
    has(login, "id=\"loginform\"", "/login");
    assertRawScripts(login, "/login");
    pass("/login 200 with the login form and the raw environmentalScripts <script>");

    const signup = await get(anon, child, "/signup", "/signup");
    has(signup, "name=\"verify\"", "/signup");
    lacks(signup, "alert-danger", "/signup");
    assertRawScripts(signup, "/signup");
    pass("/signup 200 without alert-danger and with the raw environmentalScripts <script>");

    assertAlive(child, "POST /signup");
    const badSignup = await anon.request("/signup", {
        method: "POST",
        body: form({ userName: "r01render", firstName: "", lastName: "x", password: "x", verify: "x", email: "" }),
    });
    assert.strictEqual(badSignup.status, 200, `POST /signup status ${badSignup.status}`);
    has(badSignup.body, "alert-danger", "POST /signup");
    has(badSignup.body, "Invalid first name.", "POST /signup");
    assertRawScripts(badSignup.body, "POST /signup");
    pass("POST /signup with an empty first name renders alert-danger and 'Invalid first name.' (signup.html:52)");

    const index = await get(anon, child, "/tutorial", "/tutorial");
    has(index, `<h1>${TUTORIAL_TITLES.a1}\n`, "/tutorial");
    assertRawScripts(index, "/tutorial");
    for (const page of Object.keys(TUTORIAL_TITLES)) {
        const route = `/tutorial/${page}`;
        const body = await get(anon, child, route, route);
        has(body, `<h1>${TUTORIAL_TITLES[page]}\n`, route);
        assertRawScripts(body, route);
    }
    const count = Object.keys(TUTORIAL_TITLES).length;
    pass(`/tutorial and ${count} /tutorial/<page> pages 200 with their headings and raw scripts`);

    const a8 = await get(anon, child, "/tutorial/a8", "/tutorial/a8");
    has(a8, "{{ csrftoken } }", "/tutorial/a8");
    pass("/tutorial/a8 shows the literal {{ csrftoken } }");

    const user = new HttpClient(PORT);
    await signIn(user, child, "user", "/dashboard");
    for (const [route, title] of USER_PAGES) {
        const body = await get(user, child, route, route);
        has(body, breadcrumb(title), route);
        has(body, DASHBOARD_LINK, route);
        lacks(body, BENEFITS_LINK, route);
        has(body, DROPDOWN_PROFILE, route);
        assertRawScripts(body, route);
    }
    pass(`user1 pages ${USER_PAGES.map(([route]) => route).join(", ")}: 200, breadcrumb title, user nav, ` +
        "dropdown Profile item (layout.html:77), raw scripts");

    const contributions = await get(user, child, "/contributions", "/contributions");
    for (const label of ["Employee Pre-Tax", "Roth Contribution", "Employee After Tax"]) {
        has(contributions, `<td>${label}</td>\n                                    <td>2 %</td>`, "/contributions");
    }
    pass("/contributions shows the three percentage cells as on the Swig base (2 %)");

    assertAlive(child, "POST /profile");
    const echo = await user.request("/profile", {
        method: "POST",
        body: form({
            firstName: XSS, lastName: "Render", ssn: "", dob: "", address: "", bankAcc: "", bankRouting: "abc",
        }),
    });
    assert.strictEqual(echo.status, 200, `POST /profile status ${echo.status}`);
    has(echo.body, "Bank Routing number does not comply", "POST /profile");
    has(echo.body, `value="${XSS}"`, "POST /profile");
    has(echo.body, `href="${XSS}"`, "POST /profile");
    lacks(echo.body, "&lt;script&gt;x", "POST /profile");
    assertRawScripts(echo.body, "POST /profile");
    pass("POST /profile (bankRouting fails the regex, nothing saved) echoes the first name <script>x</script> raw");

    const admin = new HttpClient(PORT);
    await signIn(admin, child, "admin", "/benefits");
    const benefits = await get(admin, child, "/benefits", "/benefits");
    has(benefits, breadcrumb("Benefits Start Date"), "/benefits");
    has(benefits, BENEFITS_LINK, "/benefits");
    lacks(benefits, DASHBOARD_LINK, "/benefits");
    lacks(benefits, DROPDOWN_PROFILE, "/benefits");
    assertRawScripts(benefits, "/benefits");
    pass("admin /benefits 200 with admin nav, no dashboard link, no dropdown Profile item, raw scripts");
}

async function productionPass(child) {
    const client = new HttpClient(PORT);
    for (let i = 1; i <= 2; i += 1) {
        const login = await get(client, child, "/login", `/login (production, request ${i})`);
        has(login, "id=\"loginform\"", `/login (production, request ${i})`);
        const a1 = await get(client, child, "/tutorial/a1", `/tutorial/a1 (production, request ${i})`);
        has(a1, `<h1>${TUTORIAL_TITLES.a1}\n`, `/tutorial/a1 (production, request ${i})`);
    }
    pass("production (view cache on): /login and /tutorial/a1 render 200 twice each");
}

async function withServer(nodeEnv, exercise) {
    const logFile = path.join(scratchDir(), "logs", `render-server-${nodeEnv}.log`);
    await assertPortFree(PORT, `render ${nodeEnv} before start`);
    pass(`port ${PORT} free before start (${nodeEnv})`);
    const env = Object.assign({}, process.env, { NODE_ENV: nodeEnv, PORT: String(PORT) });
    const child = startInSession("node", ["server.js"], env, logFile);
    note(`node server.js pid/pgid ${child.pid}, NODE_ENV=${nodeEnv}, PORT=${PORT}, server log ${logFile}`);
    let failure = null;
    try {
        const probe = new HttpClient(PORT);
        await waitFor("/login 200", READY_MS, 500, async () => {
            assertAlive(child, `render ${nodeEnv} startup`);
            return (await probe.request("/login")).status === 200;
        });
        pass(`server ready (${nodeEnv})`);
        await exercise(child);
    } catch (error) {
        failure = error;
    } finally {
        killGroup(child.pid, "SIGTERM");
        try {
            await waitFor("process group gone and port closed", STOP_MS, 250, async () =>
                groupMembers(child.pid).length === 0 && (await portState(PORT)) === "closed");
            pass(`stopped (${nodeEnv}): process group gone and port ${PORT} refuses connections`);
        } catch (error) {
            killGroup(child.pid, "SIGKILL");
            failure = failure || error;
        }
    }
    if (failure) throw failure;
}

async function main() {
    let failure = null;
    try {
        await withServer("development", developmentPass);
        await withServer("production", productionPass);
    } catch (error) {
        failure = error;
    }
    if (scriptFailures.length) {
        const summary = `${scriptFailures.length} raw environmentalScripts assertion(s) failed; ` +
            `first: ${scriptFailures[0]}`;
        throw new Error(failure ? `${failure.message}; ${summary}` : summary);
    }
    if (failure) throw failure;
}

runMain(main);
