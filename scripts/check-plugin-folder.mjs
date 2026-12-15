// Checks plugin/moose-tracker, the folder submitted to the Claude directory (plugin path) and pinned by the Grok
// marketplace: only plugin files (manifests, .mcp.json, skills, docs, images), and a remote-only MCP config.
import { readFileSync, readdirSync, lstatSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join, relative } from "node:path";
// The one image in the repository: the Claude directory icon (the Grok manifest's logo points at the same file).
const DIR = "plugin/moose-tracker", URL = "https://mcp.moosetracker.app/mcp";
const fail = (m) => { console.error(`check-plugin-folder: ${m}`); process.exitCode = 1; };
const gitFiles = (d) => execFileSync("git", ["ls-files", "-z", "--", d], { encoding: "utf8" }).split("\0").filter(Boolean);
const ICON = ".claude-plugin/icon.png";
for (const f of gitFiles(".")) if (/\.(png|jpe?g|gif|webp|svgz?|ico|icns|bmp|avif|tiff?|woff2?|ttf|otf|eot)$/i.test(f) && f !== join(DIR, ICON)) fail("image or font outside " + DIR + "/" + ICON + ": " + f);
const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f), s = lstatSync(p); if (s.isSymbolicLink()) { fail(`symlink ${p}`); return []; } return s.isDirectory() ? walk(p) : [p]; });
for (const f of walk(DIR)) {
  const rel = relative(DIR, f), base = rel.split("/").pop();
  const ok = /^(LICENSE|NOTICE|README\.md|\.mcp\.json)$/.test(rel) || /^\.(claude|grok)-plugin\/plugin\.json$/.test(rel) ||
    /^skills\/[a-z0-9-]+\/[A-Za-z0-9-]+\.md$/.test(rel) || rel === ICON;
  if (!ok) fail(`file not allowed in the plugin folder: ${rel}`);
  if (/^(package\.json|Dockerfile|\.npmrc)$/.test(base)) fail(`config or build file in the plugin folder: ${rel}`);
}
const mcp = JSON.parse(readFileSync(join(DIR, ".mcp.json"), "utf8")), servers = Object.entries(mcp.mcpServers ?? {});
if (servers.length !== 1) fail(".mcp.json must list exactly one server");
for (const [name, s] of servers) {
  if (s.type !== "http" || s.url !== URL) fail(`${name}: must be type http at ${URL}`);
  for (const k of ["command", "args", "env", "headers"]) if (k in s) fail(`${name}: no ${k} allowed (remote only, no credentials)`);
}
for (const m of [".claude-plugin/plugin.json", ".grok-plugin/plugin.json"]) {
  const j = JSON.parse(readFileSync(join(DIR, m), "utf8"));
  if (j.name !== "moose-tracker") fail(`${m}: name must be moose-tracker`);
}
const c = JSON.parse(readFileSync(join(DIR, ".claude-plugin/plugin.json"), "utf8")), g = JSON.parse(readFileSync(join(DIR, ".grok-plugin/plugin.json"), "utf8"));
const pkg = JSON.parse(readFileSync("packages/moosetracker-mcp/package.json", "utf8"));
if (c.icon !== ICON) fail(".claude-plugin/plugin.json: icon must be " + ICON);
if (g.logo !== ICON) fail(".grok-plugin/plugin.json: logo must be " + ICON);
if (!existsSync(join(DIR, ICON))) fail("missing " + DIR + "/" + ICON);
if (c.privacyPolicyUrl !== "https://moosetracker.app/privacy") fail(".claude-plugin/plugin.json: privacyPolicyUrl must be https://moosetracker.app/privacy");
if (c.version !== g.version || c.version !== pkg.version) fail(`versions differ: claude ${c.version}, grok ${g.version}, npm ${pkg.version}`);
if (process.exitCode !== 1) console.log("check-plugin-folder: ok");
