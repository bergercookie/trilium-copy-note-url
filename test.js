// Minimal test of the pure URL builder. Run: node test.js
const fs = require("fs");
const assert = require("assert");
const src = fs.readFileSync(__dirname + "/src/copy-note-url.js", "utf8");
const window = {};
const fakeNote = { getLabelValue: () => null };
const api = { startNote: fakeNote, bindGlobalShortcut() {}, removeGlobalShortcut() {} };
const document = { addEventListener() {}, removeEventListener() {}, body: {} };
class MutationObserver { observe() {} disconnect() {} }
new Function("window", "api", "document", "MutationObserver", "Element", src)(
  window, api, document, MutationObserver, class {});
const { buildUrl } = window.copyNoteUrl;
const b = "https://trilium.example.com";
assert.strictEqual(buildUrl(b, ["root", "a", "b"], false), b + "/#root/b");
assert.strictEqual(buildUrl(b, ["root", "a", "b"], true), b + "/#root/a/b");
assert.strictEqual(buildUrl(b, ["xyz"], true), b + "/#root/xyz");
assert.strictEqual(buildUrl(b, [], true), b + "/#root");
console.log("ok");
