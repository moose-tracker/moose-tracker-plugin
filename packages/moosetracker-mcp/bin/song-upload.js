// © 2026 Kurtis Alexander. MIT License.
// Song uploads from this computer: convert from mtl or mtk with a path to a song file. A full arrangement is too long to send as tool-call
// text, and a remote server cannot read this computer's disk, so the bridge does what the server's upload URL is for: it asks the server for
// the one-time upload URL (convert with no input), PUTs the file there itself, and then calls convert again with the upload id. The song's
// bytes never pass through the model; it sees only the upload id, which then works as ref in song, render and present for 2 hours.
import { existsSync, readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const textResult = (id, text, sc) => ({ jsonrpc: "2.0", id, result: { isError: true, content: [{ type: "text", text }], structuredContent: sc } });

/** Is this call one the bridge answers on this computer? convert from mtl or mtk, given a path and no song text, url or upload id. */
export function isLocalSong(msg) {
  const a = msg && msg.method === "tools/call" && msg.params && msg.params.name === "convert" ? msg.params.arguments : null;
  return !!(a && (a.from === "mtl" || a.from === "mtk") && typeof a.path === "string" && a.path
    && !(typeof a.input === "string" && a.input) && !(typeof a.url === "string" && a.url) && !(typeof a.upload === "string" && a.upload));
}

/** The upload URL must be a Moose Tracker address (https on moosetracker.app) or the server this bridge was pointed at (--url, tests, self-hosting). */
function trusted(uploadUrl, serverUrl) {
  let u; try { u = new URL(uploadUrl); } catch { return false; }
  if (u.protocol === "https:" && (u.hostname === "moosetracker.app" || u.hostname.endsWith(".moosetracker.app"))) return true;
  try { return u.origin === new URL(serverUrl).origin; } catch { return false; }
}

/** Handles convert from mtl or mtk with a path here. `forward(msg)` sends a JSON-RPC message to the server and resolves to its replies. */
export async function songLocally(msg, forward, serverUrl) {
  const a = msg.params.arguments, id = msg.id, kind = a.from;
  const path = a.path.startsWith("~/") || a.path === "~" ? join(homedir(), a.path.slice(1)) : a.path;
  if (!existsSync(path) || !statSync(path).isFile()) return textResult(id, `There is no file at ${a.path}.`, { ok: false, problem: "no such file" });
  const bytes = readFileSync(path);
  if (!bytes.length) return textResult(id, `The file at ${a.path} is empty.`, { ok: false, problem: "empty file" });
  const { path: _path, ...rest } = a;
  const first = (await forward({ jsonrpc: "2.0", id, method: "tools/call", params: { ...msg.params, arguments: { from: kind, to: a.to } } }))[0];
  const sc = first && first.result && first.result.structuredContent;
  if (!sc || sc.status !== "need_file" || typeof sc.uploadUrl !== "string") return first || textResult(id, "The server did not return an upload URL.", { ok: false });   // its own answer (an error, or uploads are off) is the answer
  if (typeof sc.maxBytes === "number" && bytes.length > sc.maxBytes) return textResult(id, `The file is ${(bytes.length / 1048576).toFixed(1)} MB, over the server's ${sc.maxBytes / 1048576} MB limit for a ${kind === "mtk" ? ".mtk" : "MTL"} song.`, { ok: false, problem: "too big", maxBytes: sc.maxBytes });
  if (!trusted(sc.uploadUrl, serverUrl)) return textResult(id, "The upload address is not a Moose Tracker address, so the file was not sent.", { ok: false, problem: "untrusted upload address" });
  let put;
  try { put = await fetch(sc.uploadUrl, { method: "PUT", headers: { "content-type": kind === "mtk" ? "application/json" : "text/plain; charset=utf-8" }, body: bytes }); }
  catch (e) { return textResult(id, `The upload could not reach the server: ${String(e.message || e).slice(0, 200)}. Call convert again for a new upload link.`, { ok: false, problem: "upload failed" }); }
  if (!put.ok) {
    let why = ""; try { const j = JSON.parse(await put.text()); why = String(j.error || j.problem || ""); } catch { /* no body */ }
    return textResult(id, `The upload failed (HTTP ${put.status})${why ? `: ${why.slice(0, 300)}` : ""}`, { ok: false, problem: "upload refused", status: put.status });
  }
  return (await forward({ jsonrpc: "2.0", id, method: "tools/call", params: { ...msg.params, arguments: { ...rest, upload: sc.upload } } }))[0];
}
