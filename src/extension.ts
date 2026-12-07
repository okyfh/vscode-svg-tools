import * as vscode from "vscode";
import { SvgFileDecorationProvider } from "./SvgFileDecorationProvider";

export function activate(context: vscode.ExtensionContext): void {
  context.subscriptions.push(
    vscode.window.registerFileDecorationProvider(new SvgFileDecorationProvider()),
  );
}
