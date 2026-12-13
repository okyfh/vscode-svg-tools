const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const vscode = require("vscode");
const { SvgDocumentSymbolProvider } = require("../out/SvgDocumentSymbolProvider");

async function run() {
  await vscode.extensions.getExtension("okyfh.vscode-svg-tools").activate();
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "svg-outline-"));
  const cancellation = new vscode.CancellationTokenSource();
  const provider = new SvgDocumentSymbolProvider();
  const source = [
    '<?xml version="1.0"?>',
    '<svg xmlns="http://www.w3.org/2000/svg">',
    '  <!-- <fake id="comment"/> -->',
    '  <g id="outer">',
    '    <rect id="start" width="10"/>',
    '    <g id="inner"><text>😀<![CDATA[<fake/>]]></text><path d="M0 0"/></g>',
    '  </g>',
    '</svg>',
  ].join("\r\n");
  const getSymbols = (document) => provider.provideDocumentSymbols(document, cancellation.token);
  const shape = (symbols) => symbols.map((s) => ({ name: s.name, children: shape(s.children) }));
  const replace = async (document, text) => {
    const edit = new vscode.WorkspaceEdit();
    edit.replace(document.uri, new vscode.Range(document.positionAt(0), document.positionAt(document.getText().length)), text);
    assert.equal(await vscode.workspace.applyEdit(edit), true);
  };
  try {
    const uri = vscode.Uri.file(path.join(tempDir, "example.SVG"));
    await fs.writeFile(uri.fsPath, source);
    const document = await vscode.workspace.openTextDocument(uri);
    await vscode.window.showTextDocument(document);
    const symbols = getSymbols(document);
    assert.deepEqual(shape(symbols), [{ name: "svg", children: [{ name: "g#outer", children: [
      { name: "rect#start", children: [] },
      { name: "g#inner", children: [{ name: "text", children: [] }, { name: "path", children: [] }] },
    ] }] }]);
    const outer = symbols[0].children[0];
    const rect = outer.children[0];
    assert.equal(document.getText(rect.selectionRange), "rect");
    assert.equal(rect.selectionRange.start.line, 4);
    assert.equal(document.getText(rect.range), '<rect id="start" width="10"/>');
    assert.equal(document.getText(symbols[0].range), source.slice(source.indexOf("<svg")));
    const checkRanges = (nodes, parent) => {
      for (const node of nodes) {
        assert.ok(node.range.contains(node.selectionRange));
        if (parent) assert.ok(parent.range.contains(node.range));
        checkRanges(node.children, node);
      }
    };
    checkRanges(symbols);
    const pathSymbol = outer.children[1].children[1];
    assert.equal(document.getText(pathSymbol.range), '<path d="M0 0"/>');

    // Invoke the actual registered provider through VS Code, including uppercase suffixes.
    const registered = await vscode.commands.executeCommand("vscode.executeDocumentSymbolProvider", uri);
    assert.ok(registered.some((s) => s.name === "svg" && s.children?.[0]?.name === "g#outer"));
    await replace(document, source.replace('id="start"', 'id="updated"'));
    const updated = await vscode.commands.executeCommand("vscode.executeDocumentSymbolProvider", uri);
    assert.equal(updated[0].children[0].children[0].name, "rect#updated");

    for (const invalid of ["<svg><g>", "<svg><g></svg>", '<svg><rect id="oops></svg>',
      "<svg/><svg/>", "<svg>&unknown;</svg>", ""]) {
      await replace(document, invalid);
      assert.deepEqual(getSymbols(document), [], `Invalid input: ${invalid}`);
    }
    const incomplete = await vscode.commands.executeCommand("vscode.executeDocumentSymbolProvider", uri);
    // The VS Code command normalizes an empty provider result to undefined.
    assert.deepEqual(incomplete ?? [], []);
    await replace(document, '<svg><g id="recovered"/></svg>');
    const recovered = await vscode.commands.executeCommand("vscode.executeDocumentSymbolProvider", uri);
    assert.equal(recovered[0].children[0].name, "g#recovered");
    await replace(document, '<s:svg xmlns:s="http://www.w3.org/2000/svg"><s:g id="a&amp;b"/></s:svg>');
    assert.equal(getSymbols(document)[0].children[0].name, "s:g#a&b");
    await replace(document, '<svg><rect data-note="1 > 0" id="a"/></svg>');
    assert.equal(document.getText(getSymbols(document)[0].children[0].selectionRange), "rect");
    await replace(document, "<html><body/></html>");
    assert.deepEqual(getSymbols(document), []);
    cancellation.cancel();
    assert.deepEqual(getSymbols(document), []);
    assert.equal(await fs.readFile(uri.fsPath, "utf8"), source, "Outline must not write the SVG file");
    // Check the checked-in demo, which the manual acceptance steps and screenshot use.
    const demoUri = vscode.Uri.file(path.join(__dirname, "../examples/outline/flowchart.svg"));
    const demo = await vscode.workspace.openTextDocument(demoUri);
    const demoSymbols = await vscode.commands.executeCommand("vscode.executeDocumentSymbolProvider", demoUri);
    const demoRoot = demoSymbols?.find((symbol) => symbol.name === "svg");
    const demoGroup = demoRoot?.children.find((symbol) => symbol.name === "g#flowchart");
    const demoRect = demoGroup?.children.find((symbol) => symbol.name === "rect#start");
    assert.ok(demoRect, "The shipped example must expose the rect#start node from the acceptance steps");
    assert.deepEqual(demoRect.selectionRange.start, new vscode.Position(2, 5));
    assert.equal(demo.getText(demoRect.selectionRange), "rect");

    console.log("A.2 outline checks passed: hierarchy, ranges, registration, edits, malformed XML, recovery, cancellation");
  } finally {
    cancellation.dispose();
    await vscode.commands.executeCommand("workbench.action.revertAndCloseActiveEditor");
    await fs.rm(tempDir, { recursive: true, force: true });
  }
}

module.exports = { run };
