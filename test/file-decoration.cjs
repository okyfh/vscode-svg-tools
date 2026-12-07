const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const vscode = require("vscode");
const { SvgFileDecorationProvider } = require("../out/SvgFileDecorationProvider");

async function run() {
  const extension = vscode.extensions.getExtension("okyfh.vscode-svg-tools");
  assert.ok(extension, "VS Code should find the extension");
  await extension.activate();
  assert.equal(extension.isActive, true);

  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "svg-file-badges-"));
  const provider = new SvgFileDecorationProvider();
  const cancellation = new vscode.CancellationTokenSource();
  const decoration = (name) =>
    provider.provideFileDecoration(vscode.Uri.file(path.join(tempDir, name)), cancellation.token);
  const source = '<svg xmlns="http://www.w3.org/2000/svg"/>';
  try {
    await fs.mkdir(path.join(tempDir, "folder.svg"));
    await fs.writeFile(path.join(tempDir, "example.svg"), source);
    await fs.writeFile(path.join(tempDir, "folder.svg", "nested.SVG"), source);
    await fs.writeFile(path.join(tempDir, "notes.txt"), "notes");

    assert.equal((await decoration("example.svg"))?.badge, "[]");
    assert.equal((await decoration("folder.svg/nested.SVG"))?.badge, "[]");
    assert.equal(await decoration("folder.svg"), undefined);
    assert.equal(await decoration("notes.txt"), undefined);
    assert.equal(await decoration("missing.svg"), undefined);
    assert.equal(await fs.readFile(path.join(tempDir, "example.svg"), "utf8"), source);

    cancellation.cancel();
    assert.equal(await decoration("example.svg"), undefined);
    console.log("A.1 file decoration checks passed");
  } finally {
    cancellation.dispose();
    await fs.rm(tempDir, { recursive: true });
  }
}

module.exports = { run };
