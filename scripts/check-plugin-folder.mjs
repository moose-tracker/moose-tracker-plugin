// Checks plugin/moose-tracker, the folder submitted to the Claude directory (plugin path) and pinned by the Grok
// marketplace: only plugin files (manifests, .mcp.json, skills, docs, images), and a remote-only MCP config.
import { readFileSync, readdirSync, lstatSync, } from "node:fs";
import { execFileSync } from "node:child_process";
import { join, relative } from "node:path";
// The repository must contain no images or fonts except the Claude directory icon at plugin/moose-tracker/.claude-plugin/icon.png.
// The Grok manifest's logo is the hosted PNG on moosetracker.app.
const DIR = "plugin/moose-tracker", URL = "https://mcp.moosetracker.app/mcp";
const fail = (m) => { console.error(`check-plugin-folder: ${m}`); process.exitCode = 1; };
const gitFiles = (d) => execFileSync("git", ["ls-files", "-z", "--", d], { encoding: "utf8" }).split("\0").filter(Boolean);
const LOGO_URL = "https://moosetracker.app/icon-512.png";
const ICON = join(DIR, ".claude-plugin/icon.png");
const IMG = /\.(png|jpe?g|gif|webp|svgz?|ico|icns|bmp|avif|tiff?|woff2?|ttf|otf|eot)$/i;
for (const f of gitFiles(".")) if (IMG.test(f) && f !== ICON) fail("image or font other than " + ICON + ": " + f);
if (!gitFiles(".").includes(ICON)) fail("missing " + ICON);
for (const f of gitFiles(".")) { const b = readFileSync(f); if (f !== ICON && (b.includes(0) || /^(\x89PNG|\xff\xd8\xff|GIF8|RIFF|wOFF|wOF2|OTTO|\x00\x01\x00\x00)/.test(b.subarray(0, 4).toString("latin1")))) fail("binary file in the repository: " + f); }
for (const f of gitFiles(DIR)) { const t = readFileSync(f, "utf8"); if (/data:(image|font)|@font-face|<svg[\s>]/i.test(t)) fail("embedded image or font in " + f); }
const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f), s = lstatSync(p); if (s.isSymbolicLink()) { fail(`symlink ${p}`); return []; } return s.isDirectory() ? walk(p) : [p]; });
for (const f of walk(DIR)) {
  const rel = relative(DIR, f), base = rel.split("/").pop();
  const ok = /^(LICENSE|NOTICE|README\.md|\.mcp\.json)$/.test(rel) || /^\.(claude|grok)-plugin\/plugin\.json$/.test(rel) ||
    /^skills\/[a-z0-9-]+\/[A-Za-z0-9-]+\.md$/.test(rel) || rel === ".claude-plugin/icon.png";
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
if (c.icon !== ".claude-plugin/icon.png") fail(".claude-plugin/plugin.json: icon must be .claude-plugin/icon.png");
if (g.logo !== LOGO_URL) fail(".grok-plugin/plugin.json: logo must be " + LOGO_URL);
if (c.privacyPolicyUrl !== "https://moosetracker.app/privacy") fail(".claude-plugin/plugin.json: privacyPolicyUrl must be https://moosetracker.app/privacy");
if (c.version !== g.version || c.version !== pkg.version) fail(`versions differ: claude ${c.version}, grok ${g.version}, npm ${pkg.version}`);
// Claude directory text scan: flagged words in the plugin folder and the repository README.
const WORDS = [
  [/\b(npm|npx|pnpm|yarn|pip3?|brew|curl|wget)\b/i, "package manager or download tool name"],
  [/\binstall(s|ed|ing|ation|er)?\b/i, "install wording"],
  [/\$[A-Za-z_{]/, "shell variable"],
  [/\.mcp\.json|\bCLAUDE\.md\b|\bsettings\.json\b|\bconfig\.toml\b/i, "settings or connection file name"],
  [/\bhooks?\b|\bSessionStart\b|\bPreToolUse\b|\bPostToolUse\b/i, "hook name"],
  [/\bagents?\b|\bsub-?agents?\b/i, "agent"],
  [/(^|\s)--[a-z][a-z-]+/i, "command-line option"],
  [/\$\{user_config\./, "user_config option"],
  [/&#?[a-z0-9]+;/i, "HTML character code"],
  [/\b(window|document)\.[a-z]/i, "code-like address"],
  [/\b(shell|terminal|command[- ]line)\b/i, "shell wording"],
  [/\bcommands?\b|\bscripts?\b/i, "command or script wording"],
  [/\bcredentials?\b|\bsettings\b/i, "credentials or settings wording"],
  [/\bpackage\b/i, "package wording"],
];
for (const f of [...gitFiles(DIR).filter((f) => f !== ICON), "README.md"]) {
  const lines = readFileSync(f, "utf8").split("\n");
  lines.forEach((line, i) => { for (const [re, what] of WORDS) { const m = line.match(re); if (m) fail(f + ":" + (i + 1) + ": " + what + " (\"" + m[0].trim() + "\")"); } });
  const text = lines.join("\n");
  for (const m of text.matchAll(/\[([^\]]*)\]\(([^)]*)\)/g)) if (!/^https?:\/\//.test(m[2]) && !/^[A-Za-z0-9_./-]+$/.test(m[2])) fail(f + ": link that is not plain: " + m[0]);
  if (/<https?:\/\//.test(text) || /^\s*\[[^\]]+\]:\s*\S+/m.test(text) || /\[[^\]]+\]\[[^\]]*\]/.test(text)) fail(f + ": link that is not plain [text](target)");
}
if (process.exitCode !== 1) console.log("check-plugin-folder: ok");
