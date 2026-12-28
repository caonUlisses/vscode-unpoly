import type { Analysis, AttributeValueContext } from './analysis';
import type { OffsetRange } from './types';

export type WordMode = 'selector' | 'layer' | 'enum';

function isWordStop(char: string, mode: WordMode): boolean {
  if (mode === 'selector') return /[\s,()<>+~]/.test(char);
  if (mode === 'layer') return /\s/.test(char);
  return /[\s,]/.test(char);
}

export interface ValueWord {
  prefix: string;
  range: OffsetRange;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/** Word being typed at the cursor: [wordStart, wordEnd) with the prefix before the cursor. */
export function currentValueWord(analysis: Analysis, context: AttributeValueContext, mode: WordMode, offset: number): ValueWord {
  const masked = analysis.masked;
  const min = Math.min(context.contentStart, context.contentEnd);
  const max = Math.max(context.contentStart, context.contentEnd);
  const cursor = clamp(offset, min, max);
  let start = cursor;
  while (start > min && !isWordStop(masked[start - 1], mode)) start--;
  let end = cursor;
  while (end < max && !isWordStop(masked[end], mode)) end++;
  return { prefix: masked.slice(start, cursor), range: { start, end } };
}

/** Whole word under the cursor (not just the part before it). */
export function valueWordAt(analysis: Analysis, context: AttributeValueContext, mode: WordMode, offset: number): ValueWord {
  const word = currentValueWord(analysis, context, mode, offset);
  const masked = analysis.masked;
  const end = word.range.end;
  return { prefix: masked.slice(word.range.start, end), range: word.range };
}
