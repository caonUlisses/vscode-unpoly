import * as vscode from 'vscode';
import { getCompletions } from '../core/completion';
import { getDiagnostics } from '../core/diagnostics';
import { getHover } from '../core/hover';
import type { CompletionKind, CoreCompletion, DiagnosticSeverity } from '../core/types';
import { getSettings } from './config';
import { getAnalysis, isDocumentSupported, toRange } from './documents';

const COMPLETION_KIND: Record<CompletionKind, vscode.CompletionItemKind> = {
  directive: vscode.CompletionItemKind.Property,
  value: vscode.CompletionItemKind.EnumMember,
  selector: vscode.CompletionItemKind.Constant,
  symbol: vscode.CompletionItemKind.Value,
};

const SEVERITY: Record<DiagnosticSeverity, vscode.DiagnosticSeverity> = {
  error: vscode.DiagnosticSeverity.Error,
  warning: vscode.DiagnosticSeverity.Warning,
  information: vscode.DiagnosticSeverity.Information,
  hint: vscode.DiagnosticSeverity.Hint,
};

function toCompletionItem(document: vscode.TextDocument, item: CoreCompletion): vscode.CompletionItem {
  const completion = new vscode.CompletionItem(item.label, COMPLETION_KIND[item.kind]);
  completion.detail = item.detail;
  if (item.documentation) {
    const documentation = new vscode.MarkdownString(item.documentation);
    documentation.isTrusted = true;
    completion.documentation = documentation;
  }
  completion.insertText = item.isSnippet ? new vscode.SnippetString(item.insertText) : item.insertText;
  completion.range = toRange(document, item.replace);
  completion.filterText = item.filterText ?? item.label;
  if (item.sortText) completion.sortText = item.sortText;
  return completion;
}

export const completionProvider: vscode.CompletionItemProvider = {
  provideCompletionItems(document, position, _token, context) {
    const settings = getSettings();
    if (!isDocumentSupported(document, settings)) return undefined;
    const analysis = getAnalysis(document);
    const items = getCompletions(analysis, document.offsetAt(position), {
      snippets: settings.snippets,
      selectorSymbols: settings.selectorSymbols,
      explicitInvocation: context.triggerKind === vscode.CompletionTriggerKind.Invoke,
    });
    if (!items || items.length === 0) return undefined;
    return items.map((item) => toCompletionItem(document, item));
  },
};

export const hoverProvider: vscode.HoverProvider = {
  provideHover(document, position) {
    const settings = getSettings();
    if (!isDocumentSupported(document, settings)) return undefined;
    const analysis = getAnalysis(document);
    const hover = getHover(analysis, document.offsetAt(position));
    if (!hover) return undefined;
    const markdown = new vscode.MarkdownString(hover.markdown);
    markdown.isTrusted = true;
    return new vscode.Hover(markdown, toRange(document, hover.range));
  },
};

export const codeActionProvider: vscode.CodeActionProvider = {
  provideCodeActions(document, _range, context) {
    const settings = getSettings();
    if (!isDocumentSupported(document, settings)) return undefined;
    const analysis = getAnalysis(document);
    const coreDiagnostics = getDiagnostics(analysis, settings.diagnostics);
    const actions: vscode.CodeAction[] = [];
    for (const diagnostic of context.diagnostics) {
      if (diagnostic.source !== 'Unpoly') continue;
      const start = document.offsetAt(diagnostic.range.start);
      const end = document.offsetAt(diagnostic.range.end);
      const match = coreDiagnostics.find(
        (candidate) =>
          candidate.range.start === start && candidate.range.end === end && candidate.message === diagnostic.message,
      );
      if (!match?.fix) continue;
      const action = new vscode.CodeAction(match.fix.title, vscode.CodeActionKind.QuickFix);
      action.diagnostics = [diagnostic];
      const edit = new vscode.WorkspaceEdit();
      edit.replace(document.uri, toRange(document, match.fix.range), match.fix.newText);
      action.edit = edit;
      actions.push(action);
    }
    return actions.length > 0 ? actions : undefined;
  },
};

export { SEVERITY as DIAGNOSTIC_SEVERITY };
