import type { OffsetRange } from './types';

export interface MaskResult {
  masked: string;
  ranges: OffsetRange[];
}

function maskSpan(chars: string[], ranges: OffsetRange[], start: number, end: number): void {
  if (end <= start) return;
  for (let i = start; i < end; i++) {
    if (chars[i] !== '\n' && chars[i] !== '\r') chars[i] = ' ';
  }
  ranges.push({ start, end });
}

function applyRegex(chars: string[], ranges: OffsetRange[], pattern: RegExp): void {
  const text = chars.join('');
  const regex = new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : pattern.flags + 'g');
  for (const match of text.matchAll(regex)) {
    if (match.index === undefined) continue;
    maskSpan(chars, ranges, match.index, match.index + match[0].length);
  }
}

function findClosing(chars: string[], openIndex: number, closeChar: string): number {
  let quote: string | undefined;
  for (let i = openIndex + 1; i < chars.length; i++) {
    const char = chars[i];
    if (quote) {
      if (char === '\\') {
        i++;
        continue;
      }
      if (char === quote) quote = undefined;
      continue;
    }
    if (char === '"' || char === "'") {
      quote = char;
      continue;
    }
    if (char === closeChar) return i + 1;
  }
  return -1;
}

function findBalancedParen(chars: string[], openIndex: number): number {
  let depth = 0;
  let quote: string | undefined;
  for (let i = openIndex; i < chars.length; i++) {
    const char = chars[i];
    if (quote) {
      if (char === '\\') {
        i++;
        continue;
      }
      if (char === quote) quote = undefined;
      continue;
    }
    if (char === '"' || char === "'") {
      quote = char;
      continue;
    }
    if (char === '(') depth++;
    else if (char === ')') {
      depth--;
      if (depth === 0) return i + 1;
    }
  }
  return -1;
}

function maskFreeMarker(chars: string[], ranges: OffsetRange[]): void {
  const angleOpeners = ['</#', '</@', '<#', '<@'];
  const bracketOpeners = ['[/#', '[/@', '[#', '[@', '[='];
  let i = 0;
  while (i < chars.length) {
    const chunk = chars.slice(i, i + 3).join('');
    const angleOpener = angleOpeners.find((opener) => chunk.startsWith(opener));
    if (angleOpener) {
      const end = findClosing(chars, i + angleOpener.length - 1, '>');
      if (end !== -1) {
        maskSpan(chars, ranges, i, end);
        i = end;
        continue;
      }
    }
    const bracketOpener = bracketOpeners.find((opener) => chunk.startsWith(opener));
    if (bracketOpener) {
      const end = findClosing(chars, i + bracketOpener.length - 1, ']');
      if (end !== -1) {
        maskSpan(chars, ranges, i, end);
        i = end;
        continue;
      }
    }
    i++;
  }
}

function maskBladeDirectives(chars: string[], ranges: OffsetRange[]): void {
  const isWord = (char: string | undefined) => !!char && /[A-Za-z0-9_]/.test(char);
  for (let i = 0; i < chars.length; i++) {
    if (chars[i] !== '@') continue;
    const previous = i > 0 ? chars[i - 1] : '';
    if (previous && /[A-Za-z0-9_.]/.test(previous)) continue;
    let j = i + 1;
    if (!/[A-Za-z_]/.test(chars[j] ?? '')) continue;
    while (j < chars.length && isWord(chars[j])) j++;
    let k = j;
    while (k < chars.length && /\s/.test(chars[k])) k++;
    if (chars[k] !== '(') continue;
    const close = findBalancedParen(chars, k);
    if (close !== -1) {
      maskSpan(chars, ranges, i, close);
      i = close - 1;
    }
  }
}

function mergeRanges(ranges: OffsetRange[]): OffsetRange[] {
  if (ranges.length === 0) return [];
  const sorted = [...ranges].sort((a, b) => a.start - b.start || a.end - b.end);
  const merged: OffsetRange[] = [];
  for (const range of sorted) {
    const last = merged[merged.length - 1];
    if (last && range.start <= last.end) {
      last.end = Math.max(last.end, range.end);
    } else {
      merged.push({ start: range.start, end: range.end });
    }
  }
  return merged;
}

/**
 * Replaces template expressions, template comments and raw-text element
 * content with spaces. Newlines and string length are preserved so offsets
 * remain valid for the original document.
 */
export function maskTemplates(source: string): MaskResult {
  const chars = source.split('');
  const ranges: OffsetRange[] = [];

  // PHP / ASP-style tags.
  applyRegex(chars, ranges, /<\?[\s\S]*?\?>/g);
  applyRegex(chars, ranges, /<%[\s\S]*?%>/g);

  // Blade / Handlebars comments and Blade raw echoes.
  applyRegex(chars, ranges, /{{--[\s\S]*?--}}/g);
  applyRegex(chars, ranges, /{{!--[\s\S]*?--}}/g);
  applyRegex(chars, ranges, /{!![\s\S]*?!!}/g);
  applyRegex(chars, ranges, /@php\b[\s\S]*?@endphp\b/gi);

  // Django comment blocks must be masked as a whole before their inner tags.
  applyRegex(chars, ranges, /{%\s*comment\b[\s\S]*?{%\s*endcomment\s*%}/g);

  // FreeMarker comments and directives.
  applyRegex(chars, ranges, /<#--[\s\S]*?-->/g);
  applyRegex(chars, ranges, /\[#--[\s\S]*?--\]/g);
  maskFreeMarker(chars, ranges);

  // Blade directive calls like @if(...), @class([...]), keeping block bodies visible.
  maskBladeDirectives(chars, ranges);

  // Mustache / Django / Jinja / Twig / Liquid / Handlebars expressions.
  applyRegex(chars, ranges, /{{{[\s\S]*?}}}/g);
  applyRegex(chars, ranges, /\{\{[\s\S]*?\}\}/g);
  applyRegex(chars, ranges, /\{%[\s\S]*?%\}/g);
  applyRegex(chars, ranges, /\{#[\s\S]*?#\}/g);
  applyRegex(chars, ranges, /\$\{[\s\S]*?\}/g);


  return { masked: chars.join(''), ranges: mergeRanges(ranges) };
}
