import { analyze, type Analysis } from '../src/core/analysis';
import { getCompletions } from '../src/core/completion';
import type { CompletionOptions } from '../src/core/types';

export interface CursorFixture {
  text: string;
  offset: number;
}

export function parseCursor(input: string): CursorFixture {
  const marker = input.indexOf('|');
  if (marker === -1) throw new Error(`Missing cursor marker in fixture: ${input}`);
  return { text: input.slice(0, marker) + input.slice(marker + 1), offset: marker };
}

export interface CompletionFixtureResult {
  analysis: Analysis;
  offset: number;
  items: ReturnType<typeof getCompletions>;
  labels: string[];
}

export function complete(
  input: string,
  options: Partial<CompletionOptions> = {},
): CompletionFixtureResult {
  const { text, offset } = parseCursor(input);
  const analysis = analyze(text);
  const items = getCompletions(analysis, offset, {
    snippets: true,
    selectorSymbols: true,
    explicitInvocation: false,
    ...options,
  });
  return { analysis, offset, items, labels: items?.map((item) => item.label) ?? [] };
}

export function analyzeFixture(input: string): { analysis: Analysis; offset: number } {
  const { text, offset } = parseCursor(input);
  return { analysis: analyze(text), offset };
}
