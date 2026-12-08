// Checks plugin/moose-tracker, the folder submitted to the Claude directory (plugin path) and pinned by the Grok
// marketplace: only plugin files (manifests, .mcp.json, skills, docs, images), and a remote-only MCP config.
import { readFileSync, readdirSync, lstatSync } from "node:fs";
import { join, relative } from "node:path";
const DIR = "plugin/moose-tracker", URL = "https://mcp.moosetracker.app/mcp";
const fail = (m) => { console.error(`check-plugin-folder: ${m}`); process.exitCode = 1; };
const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f), s = lstatSync(p); if (s.isSymbolicLink()) { fail(`symlink ${p}`); return []; } return s.isDirectory() ? walk(p) : [p]; });
for (const f of walk(DIR)) {
  const rel = relative(DIR, f), base = rel.split("/").pop();
  const ok = /^(LICENSE|NOTICE|README\.md|\.mcp\.json)$/.test(rel) || /^\.(claude|grok)-plugin\/plugin\.json$/.test(rel) ||
    /^skills\/[a-z0-9-]+\/[A-Za-z0-9-]+\.md$/.test(rel) || /^assets\/[a-z0-9-]+\.(png|svg)$/.test(rel);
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
if (c.version !== g.version || c.version !== pkg.version) fail(`versions differ: claude ${c.version}, grok ${g.version}, npm ${pkg.version}`);
if (process.exitCode !== 1) console.log("check-plugin-folder: ok");
