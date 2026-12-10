import * as vscode from "vscode";
import { SaxesParser } from "saxes";

/** Adapts XML elements and source offsets to VS Code's native Outline. */
export class SvgDocumentSymbolProvider implements vscode.DocumentSymbolProvider {
  provideDocumentSymbols(
    document: vscode.TextDocument,
    token: vscode.CancellationToken,
  ): vscode.DocumentSymbol[] {
    if (token.isCancellationRequested) return [];

    const source = document.getText();
    const roots: vscode.DocumentSymbol[] = [];
    const stack: vscode.DocumentSymbol[] = [];
    const parser = new SaxesParser({ xmlns: true });
    let openingOffset = 0;
    let svgRoot = false;

    // Saxes positions, like TextDocument.positionAt, are UTF-16 string offsets.
    parser.on("opentagstart", () => {
      openingOffset = source.lastIndexOf("<", parser.position - 1);
    });
    parser.on("opentag", (tag) => {
      if (token.isCancellationRequested) return;
      if (stack.length === 0) {
        svgRoot = tag.local === "svg" &&
          (tag.uri === "" || tag.uri === "http://www.w3.org/2000/svg");
      }
      const start = document.positionAt(openingOffset);
      const nameStart = document.positionAt(openingOffset + 1);
      const nameEnd = document.positionAt(openingOffset + 1 + tag.name.length);
      const id = tag.attributes.id?.value;
      const symbol = new vscode.DocumentSymbol(
        id ? `${tag.name}#${id}` : tag.name,
        "",
        vscode.SymbolKind.Object,
        new vscode.Range(start, document.positionAt(parser.position)),
        new vscode.Range(nameStart, nameEnd),
      );
      const siblings = stack.length ? stack[stack.length - 1].children : roots;
      siblings.push(symbol);
      stack.push(symbol);
    });
    parser.on("closetag", () => {
      if (token.isCancellationRequested) return;
      const symbol = stack.pop();
      if (symbol) {
        symbol.range = new vscode.Range(symbol.range.start, document.positionAt(parser.position));
      }
    });
    // Abort immediately on invalid XML; never return a misleading partial tree.
    parser.on("error", (error) => { throw error; });

    try {
      parser.write(source).close();
    } catch {
      // Incomplete XML is normal while typing. A later request reparses the document.
      return [];
    }
    return !token.isCancellationRequested && svgRoot ? roots : [];
  }
}
