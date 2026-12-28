import * as vscode from 'vscode';
import { getDiagnostics } from '../core/diagnostics';
import { getSettings } from './config';
import { getAnalysis, isDocumentSupported, toRange } from './documents';
import { DIAGNOSTIC_SEVERITY } from './providers';

const REFRESH_DELAY_MS = 180;

export class DiagnosticsController implements vscode.Disposable {
  private readonly collection = vscode.languages.createDiagnosticCollection('unpoly');
  private readonly timers = new Map<string, ReturnType<typeof setTimeout>>();
  private readonly disposables: vscode.Disposable[];

  constructor() {
    this.disposables = [
      vscode.workspace.onDidOpenTextDocument((document) => this.refresh(document)),
      vscode.workspace.onDidChangeTextDocument((event) => {
        if (event.contentChanges.length > 0) this.schedule(event.document);
      }),
      vscode.workspace.onDidCloseTextDocument((document) => this.clear(document)),
      vscode.workspace.onDidChangeConfiguration((event) => {
        if (event.affectsConfiguration('unpoly')) this.refreshAll();
      }),
    ];
  }

  start(): void {
    this.refreshAll();
  }

  private refresh(document: vscode.TextDocument): void {
    const settings = getSettings();
    if (!isDocumentSupported(document, settings)) {
      this.collection.delete(document.uri);
      return;
    }
    try {
      const analysis = getAnalysis(document);
      const diagnostics = getDiagnostics(analysis, settings.diagnostics).map((coreDiagnostic) => {
        const diagnostic = new vscode.Diagnostic(
          toRange(document, coreDiagnostic.range),
          coreDiagnostic.message,
          DIAGNOSTIC_SEVERITY[coreDiagnostic.severity],
        );
        diagnostic.source = 'Unpoly';
        diagnostic.code = coreDiagnostic.code;
        return diagnostic;
      });
      this.collection.set(document.uri, diagnostics);
    } catch (error) {
      console.error('[unpoly-intellisense] Failed to compute diagnostics', error);
    }
  }

  private schedule(document: vscode.TextDocument): void {
    const key = document.uri.toString();
    const existing = this.timers.get(key);
    if (existing) clearTimeout(existing);
    this.timers.set(
      key,
      setTimeout(() => {
        this.timers.delete(key);
        this.refresh(document);
      }, REFRESH_DELAY_MS),
    );
  }

  private clear(document: vscode.TextDocument): void {
    const key = document.uri.toString();
    const existing = this.timers.get(key);
    if (existing) clearTimeout(existing);
    this.timers.delete(key);
    this.collection.delete(document.uri);
  }

  private refreshAll(): void {
    for (const document of vscode.workspace.textDocuments) {
      const key = document.uri.toString();
      const existing = this.timers.get(key);
      if (existing) {
        clearTimeout(existing);
        this.timers.delete(key);
      }
      this.refresh(document);
    }
  }

  dispose(): void {
    for (const timer of this.timers.values()) clearTimeout(timer);
    this.timers.clear();
    for (const disposable of this.disposables) disposable.dispose();
    this.collection.dispose();
  }
}
