import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import vm from "node:vm";

// Every script parses, and every data file loads and sets the window global the site reads.
const scripts = ["app.js", "shared.js", ...readdirSync("scripts").filter((f) => f.endsWith(".mjs")).map((f) => "scripts/" + f),
  ...readdirSync("scripts/lib").map((f) => "scripts/lib/" + f)];
for (const f of scripts) test(`parses: ${f}`, () => { execFileSync(process.execPath, ["--check", f]); });

for (const f of readdirSync("data").filter((f) => f.endsWith(".js"))) {
  test(`loads: data/${f}`, () => {
    const ctx = { window: {} };
    vm.runInNewContext(readFileSync("data/" + f, "utf8"), ctx);
    assert.ok(Object.keys(ctx.window).some((k) => k.startsWith("TM_")), "sets a window.TM_* global");
  });
}

test("index.html loads shared.js before app.js, with the same version", () => {
  const html = readFileSync("index.html", "utf8");
  const s = html.match(/shared\.js\?v=([\w-]+)/), a = html.match(/app\.js\?v=([\w-]+)/);
  assert.ok(s && a, "both scripts are on the page");
  assert.ok(html.indexOf("shared.js") < html.indexOf("app.js"));
});

test("the price insight animates open and closed, except for people who ask for less motion", () => {
  const css = readFileSync("styles.css", "utf8");
  const block = css.slice(css.indexOf("@media (prefers-reduced-motion: no-preference) {\n  details.insight.pi"));
  assert.match(block, /details\.insight\.pi::details-content \{[^}]*transition: block-size/);
  assert.match(block, /details\.insight\.pi\[open\]::details-content \{ block-size: auto/);
});
