import * as vscode from 'vscode';
import { DEFAULT_EXCLUDE } from '../core/files';
import type { DiagnosticOptions } from '../core/types';

export interface ExtensionSettings {
  enabled: boolean;
  include: string[];
  exclude: string[];
  snippets: boolean;
  selectorSymbols: boolean;
  diagnostics: DiagnosticOptions;
}

function normalizeDiagnosticSetting<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}

export function getSettings(): ExtensionSettings {
  const config = vscode.workspace.getConfiguration('unpoly');
  const unknownDirectives = normalizeDiagnosticSetting(
    config.get('diagnostics.unknownDirectives', 'warning'),
    ['off', 'information', 'warning', 'error'] as const,
    'warning',
  );
  const deprecated = normalizeDiagnosticSetting(
    config.get('diagnostics.deprecated', 'warning'),
    ['off', 'information', 'warning', 'error'] as const,
    'warning',
  );
  return {
    enabled: config.get<boolean>('enabled', true),
    include: config.get<string[]>('files.include', []),
    exclude: config.get<string[]>('files.exclude', DEFAULT_EXCLUDE),
    snippets: config.get<boolean>('completion.snippets', true),
    selectorSymbols: config.get<boolean>('completion.selectorSymbols', true),
    diagnostics: { unknownDirectives, deprecated },
  };
}
