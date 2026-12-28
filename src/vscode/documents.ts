import * as vscode from 'vscode';
import { analyze, type Analysis } from '../core/analysis';
import { isSupportedDocument as isSupportedCoreDocument } from '../core/files';
import type { OffsetRange } from '../core/types';
import { getSettings, type ExtensionSettings } from './config';

interface CacheEntry {
  version: number;
  analysis: Analysis;
}

const analysisCache = new WeakMap<vscode.TextDocument, CacheEntry>();

export function getAnalysis(document: vscode.TextDocument): Analysis {
  const cached = analysisCache.get(document);
  if (cached && cached.version === document.version) return cached.analysis;
  const analysis = analyze(document.getText());
  analysisCache.set(document, { version: document.version, analysis });
  return analysis;
}

export function isDocumentSupported(document: vscode.TextDocument, settings: ExtensionSettings = getSettings()): boolean {
  if (!settings.enabled) return false;
  return isSupportedCoreDocument(
    {
      fsPath: document.uri.fsPath,
      fileName: document.fileName,
      languageId: document.languageId,
    },
    { include: settings.include, exclude: settings.exclude },
  );
}

export function toRange(document: vscode.TextDocument, range: OffsetRange): vscode.Range {
  return new vscode.Range(document.positionAt(range.start), document.positionAt(range.end));
}
