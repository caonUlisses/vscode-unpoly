export interface OffsetRange {
  start: number;
  end: number;
}

export interface DeprecatedInfo {
  message: string;
  replacement?: string;
  requires?: string;
}

export interface DirectiveDoc {
  name: string;
  namespace?: string;
  url: string;
  summary: string;
  description: string;
  flag: boolean;
  defaultValue?: string;
  exampleLanguage?: string;
  example?: string;
  valueVariants?: string[];
  experimental?: boolean;
  deprecated?: DeprecatedInfo;
}

export interface SelectorDoc {
  name: string;
  namespace?: string;
  url: string;
  summary: string;
  description: string;
}

export interface ValueVariant {
  value: string;
  summary: string;
  description: string;
  url: string;
}

export interface Catalog {
  unpolyVersion: string;
  source: string;
  directives: Record<string, DirectiveDoc>;
  selectors: Record<string, SelectorDoc>;
  valueVariants: Record<string, ValueVariant[]>;
}

export type CompletionKind = 'directive' | 'value' | 'selector' | 'symbol';

export interface CoreCompletion {
  label: string;
  kind: CompletionKind;
  detail?: string;
  documentation?: string;
  insertText: string;
  isSnippet: boolean;
  replace: OffsetRange;
  filterText?: string;
  sortText?: string;
}

export interface CoreHover {
  markdown: string;
  range: OffsetRange;
}

export interface CoreFix {
  title: string;
  range: OffsetRange;
  newText: string;
}

export type DiagnosticSeverity = 'error' | 'warning' | 'information' | 'hint';

export interface CoreDiagnostic {
  message: string;
  range: OffsetRange;
  severity: DiagnosticSeverity;
  code: string;
  fix?: CoreFix;
}

export interface CompletionOptions {
  snippets: boolean;
  selectorSymbols: boolean;
  explicitInvocation: boolean;
}

export interface DiagnosticOptions {
  unknownDirectives: 'off' | 'information' | 'warning' | 'error';
  deprecated: 'off' | 'information' | 'warning' | 'error';
}
