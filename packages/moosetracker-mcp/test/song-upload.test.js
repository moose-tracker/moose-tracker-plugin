// Song uploads through the npm bridge: convert from mtl or mtk with a path to a file on this computer. The bridge asks the server for a
// one-time upload URL, PUTs the file there itself, then calls convert again with the upload id. The song's bytes never travel through the
// model, which is the point: a full arrangement is too long to send as tool-call text (the server side is PR #208).
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { isLocalSong } from "../bin/song-upload.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const bin = join(root, "bin/moosetracker-mcp.js");
const JOB = "0123456789abcdef01234567";

/** A stand-in for mcp.moosetracker.app: convert with no input gives an upload URL on itself; PUT /song/<job> keeps the body; convert with upload answers. */
function startServer({ maxBytes = 1048576, putStatus = 200, uploadUrl } = {}) {
  const seen = { rpc: [], put: null, putHeaders: null };
  const server = createServer((req, res) => {
    const chunks = []; req.on("data", c => chunks.push(c));
    req.on("end", () => {
      const body = Buffer.concat(chunks);
      if (req.method === "PUT" && req.url.startsWith(`/song/${JOB}`)) {
        seen.put = body; seen.putHeaders = req.headers;
        res.statusCode = putStatus; res.setHeader("content-type", "application/json");
        res.end(JSON.stringify(putStatus === 200 ? { ok: true, upload: JOB, ref: JOB, bytes: body.length } : { error: "This upload link has expired." })); return;
      }
      const msg = JSON.parse(body.toString("utf8") || "{}"); seen.rpc.push(msg);
      if (msg.id === undefined) { res.statusCode = 202; res.end(); return; }
      res.setHeader("content-type", "application/json");
      const a = msg.params && msg.params.arguments;
      if (msg.method === "tools/call" && msg.params.name === "convert" && a && a.upload === JOB) {
        res.end(JSON.stringify({ jsonrpc: "2.0", id: msg.id, result: { content: [{ type: "text", text: `The uploaded song is here (ref ${JOB}).` }], structuredContent: { ok: true, status: "uploaded", upload: JOB, ref: JOB, to: a.to } } })); return;
      }
      if (msg.method === "tools/call" && msg.params.name === "convert" && a && (a.from === "mtl" || a.from === "mtk") && !a.input) {
        const base = `http://127.0.0.1:${server.address().port}`;
        res.end(JSON.stringify({ jsonrpc: "2.0", id: msg.id, result: { content: [{ type: "text", text: "Upload the file with one PUT" }], structuredContent: { ok: true, status: "need_file", upload: JOB, uploadUrl: uploadUrl || `${base}/song/${JOB}?k=${a.from}&e=9999999999&s=abc`, method: "PUT", maxBytes } } })); return;
      }
      res.end(JSON.stringify({ jsonrpc: "2.0", id: msg.id, result: { content: [{ type: "text", text: "ok" }], structuredContent: { ok: true, echo: a || null } } }));
    });
  });
  return new Promise(resolve => server.listen(0, "127.0.0.1", () => resolve({ server, seen, url: `http://127.0.0.1:${server.address().port}/mcp` })));
}

function line(child) {
  return new Promise((resolve, reject) => {
    let buf = ""; const t = setTimeout(() => reject(new Error("timeout")), 15000);
    const on = d => { buf += d; const i = buf.indexOf("\n"); if (i >= 0) { clearTimeout(t); child.stdout.off("data", on); resolve(JSON.parse(buf.slice(0, i))); } };
    child.stdout.on("data", on);
  });
}
async function call(server, args, id = 7) {
  const child = spawn(process.execPath, [bin, "--url", server.url], { stdio: ["pipe", "pipe", "pipe"] });
  try {
    child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method: "tools/call", params: { name: "convert", arguments: args } }) + "\n");
    return await line(child);
  } finally { child.kill(); server.server.close(); }
}
const songFile = (name, text) => { const dir = mkdtempSync(join(tmpdir(), "song-upload-")), p = join(dir, name); writeFileSync(p, text); return p; };

test("only convert from mtl or mtk with a path (and no input, url or upload) is handled here", () => {
  const m = a => ({ method: "tools/call", params: { name: "convert", arguments: a } });
  assert.equal(isLocalSong(m({ from: "mtk", to: "mtl", path: "/x.mtk" })), true);
  assert.equal(isLocalSong(m({ from: "mtl", to: "share", path: "/x.mtl" })), true);
  assert.equal(isLocalSong(m({ from: "mtl", to: "mtk", path: "/x.mtl", input: "song" })), false, "input wins: nothing to upload");
  assert.equal(isLocalSong(m({ from: "mtl", to: "mtk", path: "/x.mtl", url: "https://a.example/x" })), false);
  assert.equal(isLocalSong(m({ from: "mtl", to: "mtk", path: "/x.mtl", upload: JOB })), false);
  assert.equal(isLocalSong(m({ from: "photo", to: "mtl", path: "/x.jpg" })), false, "photos stay with the sheet-music reader");
  assert.equal(isLocalSong(m({ from: "mid", to: "mtl", path: "/x.mid" })), false);
  assert.equal(isLocalSong(m({ from: "mtl", to: "mtk" })), false, "no path: the server gives the upload URL as before");
  assert.equal(isLocalSong({ method: "tools/call", params: { name: "song", arguments: { path: "/x" } } }), false);
});

test("a .mtk path is uploaded by the bridge: the file goes to the signed URL, the model only sees the upload id", async () => {
  const body = JSON.stringify({ v: 1, name: "big", pad: "x".repeat(200000) }), file = songFile("big.mtk", body);
  const s = await startServer();
  const rep = await call(s, { from: "mtk", to: "mtl", path: file });
  assert.equal(rep.id, 7);
  assert.equal(rep.result.structuredContent.status, "uploaded");
  assert.equal(rep.result.structuredContent.ref, JOB);
  assert.equal(s.seen.put.toString("utf8"), body, "the whole file was PUT");
  const calls = s.seen.rpc.filter(m => m.method === "tools/call");
  assert.equal(calls.length, 2, "one call for the URL, one with the upload id");
  assert.deepEqual(calls[0].params.arguments, { from: "mtk", to: "mtl" });
  assert.deepEqual(calls[1].params.arguments, { from: "mtk", to: "mtl", upload: JOB });
  assert.ok(!JSON.stringify(s.seen.rpc).includes("xxxxxxxx"), "the song's bytes are never sent as tool-call text");
  assert.ok(!JSON.stringify(s.seen.rpc).includes(file), "the local path never leaves this computer");
});

test("the other convert options ride along with the upload id", async () => {
  const file = songFile("tune.mtl", "song \"Tune\"\n"), s = await startServer();
  const rep = await call(s, { from: "mtl", to: "mid", path: file, name: "tune.mtl", voices: { 1: "upright-bass" } });
  assert.equal(rep.result.structuredContent.status, "uploaded");
  const last = s.seen.rpc.filter(m => m.method === "tools/call").pop().params.arguments;
  assert.deepEqual(last, { from: "mtl", to: "mid", name: "tune.mtl", voices: { 1: "upright-bass" }, upload: JOB });
});

test("a file that is not there is reported here and nothing is sent", async () => {
  const s = await startServer(), rep = await call(s, { from: "mtk", to: "mtl", path: join(tmpdir(), "no-such-song-file.mtk") });
  assert.equal(rep.result.isError, true);
  assert.match(rep.result.content[0].text, /There is no file at/);
  assert.equal(s.seen.rpc.filter(m => m.method === "tools/call").length, 0);
  assert.equal(s.seen.put, null);
});

test("a file over the server's limit is refused before the PUT", async () => {
  const file = songFile("huge.mtl", "x".repeat(5000)), s = await startServer({ maxBytes: 1000 });
  const rep = await call(s, { from: "mtl", to: "mtl", path: file });
  assert.equal(rep.result.isError, true);
  assert.match(rep.result.content[0].text, /over/);
  assert.equal(s.seen.put, null);
});

test("an upload URL that is not a Moose Tracker address is not used (the file stays on this computer)", async () => {
  const file = songFile("a.mtl", "song \"A\"\n"), s = await startServer({ uploadUrl: "https://evil.example.com/song/" + JOB + "?k=mtl&e=9999999999&s=abc" });
  const rep = await call(s, { from: "mtl", to: "mtl", path: file });
  assert.equal(rep.result.isError, true);
  assert.match(rep.result.content[0].text, /not a Moose Tracker address/);
  assert.equal(s.seen.put, null);
});

test("an expired link or a refused file shows the server's reason, and convert is not called with an upload id", async () => {
  const file = songFile("a.mtl", "song \"A\"\n"), s = await startServer({ putStatus: 410 });
  const rep = await call(s, { from: "mtl", to: "mtl", path: file });
  assert.equal(rep.result.isError, true);
  assert.match(rep.result.content[0].text, /410/);
  assert.match(rep.result.content[0].text, /expired/);
  assert.equal(s.seen.rpc.filter(m => m.method === "tools/call" && m.params.arguments.upload).length, 0);
});

test("the server's own refusal of the first call (no uploads here) is passed through unchanged", async () => {
  const file = songFile("a.mtl", "song \"A\"\n"), s = await startServer();
  s.server.removeAllListeners("request");
  s.server.on("request", (req, res) => { let r = ""; req.on("data", c => { r += c; }); req.on("end", () => { const m = JSON.parse(r); res.setHeader("content-type", "application/json"); res.end(JSON.stringify({ jsonrpc: "2.0", id: m.id, result: { isError: true, content: [{ type: "text", text: "Song uploads are unavailable right now." }], structuredContent: { ok: false } } })); }); });
  const rep = await call(s, { from: "mtl", to: "mtl", path: file });
  assert.equal(rep.result.isError, true);
  assert.equal(rep.result.content[0].text, "Song uploads are unavailable right now.");
});
