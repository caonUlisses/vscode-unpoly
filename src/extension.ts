import * as vscode from 'vscode';
import { DiagnosticsController } from './vscode/diagnostics';
import { codeActionProvider, completionProvider, hoverProvider } from './vscode/providers';

export function activate(context: vscode.ExtensionContext): void {
  const selector: vscode.DocumentSelector = [{ scheme: 'file' }, { scheme: 'untitled' }];

  context.subscriptions.push(
    vscode.languages.registerCompletionItemProvider(selector, completionProvider, '-', '=', '"', "'", ' ', '/'),
    vscode.languages.registerHoverProvider(selector, hoverProvider),
    vscode.languages.registerCodeActionsProvider(selector, codeActionProvider, {
      providedCodeActionKinds: [vscode.CodeActionKind.QuickFix],
    }),
  );

  const diagnostics = new DiagnosticsController();
  context.subscriptions.push(diagnostics);
  diagnostics.start();
}

export function deactivate(): void {
  // Nothing to clean up beyond the disposables registered in activate().
}
