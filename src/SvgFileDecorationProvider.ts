import * as vscode from "vscode";

export class SvgFileDecorationProvider implements vscode.FileDecorationProvider {
  async provideFileDecoration(
    uri: vscode.Uri,
    token: vscode.CancellationToken,
  ): Promise<vscode.FileDecoration | undefined> {
    if (!uri.path.toLowerCase().endsWith(".svg") || token.isCancellationRequested) {
      return undefined;
    }

    // A directory can end in .svg as well. Use the workspace file system to tell them apart.
    let stat: vscode.FileStat;
    try {
      stat = await vscode.workspace.fs.stat(uri);
    } catch {
      // The Explorer may request a decoration for an entry that just disappeared.
      return undefined;
    }

    if (token.isCancellationRequested || (stat.type & vscode.FileType.File) === 0) {
      return undefined;
    }

    return new vscode.FileDecoration("[]", "SVG file");
  }
}
