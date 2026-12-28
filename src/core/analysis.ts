import { TokenType } from 'vscode-html-languageservice/lib/esm/htmlLanguageTypes';
import { createScanner } from 'vscode-html-languageservice/lib/esm/parser/htmlScanner';
import { maskTemplates } from './templateMask';
import type { OffsetRange } from './types';

export interface AttributeValueInfo {
  /** Content without surrounding quotes (masked template expressions). */
  content: string;
  contentStart: number;
  contentEnd: number;
  /** Full token range, including quotes. */
  tokenRange: OffsetRange;
  quote: '"' | "'" | null;
  closed: boolean;
}

export interface AttributeInfo {
  name: string;
  lowerName: string;
  nameRange: OffsetRange;
  /** From the start of the name through the end of the value (if any). */
  fullRange: OffsetRange;
  assignEnd?: number;
  value?: AttributeValueInfo;
  startTag: StartTagInfo;
}

export interface StartTagInfo {
  name: string;
  lowerName: string;
  nameRange: OffsetRange;
  openStart: number;
  /** End of the closing `>` or `/>`, or end of document for unclosed tags. */
  end: number;
  closed: boolean;
  attributes: AttributeInfo[];
}

export interface Analysis {
  text: string;
  masked: string;
  maskedRanges: OffsetRange[];
  tags: StartTagInfo[];
  attributes: AttributeInfo[];
}

function parseValueToken(masked: string, start: number, end: number): AttributeValueInfo {
  const tokenText = masked.slice(start, end);
  if (tokenText.startsWith('"') || tokenText.startsWith("'")) {
    const quote = tokenText[0] as '"' | "'";
    const closed = tokenText.length >= 2 && tokenText.endsWith(quote);
    const contentStart = start + 1;
    const contentEnd = closed ? end - 1 : end;
    return {
      content: masked.slice(contentStart, contentEnd),
      contentStart,
      contentEnd,
      tokenRange: { start, end },
      quote,
      closed,
    };
  }
  return {
    content: tokenText,
    contentStart: start,
    contentEnd: end,
    tokenRange: { start, end },
    quote: null,
    closed: true,
  };
}

const RAW_TEXT_TAGS = new Set(['script', 'style', 'textarea', 'title', 'xmp', 'iframe', 'noembed', 'noframes', 'plaintext']);

export function analyze(text: string): Analysis {
  const { masked, ranges } = maskTemplates(text);
  const tags: StartTagInfo[] = [];
  const attributes: AttributeInfo[] = [];
  const scanner = createScanner(masked, 0);

  let currentTag: StartTagInfo | undefined;
  let lastAttribute: AttributeInfo | undefined;
  let rawTextTag: string | undefined;
  let rawTextEndSeen = false;

  const finishTag = (end: number, closed: boolean) => {
    if (!currentTag) return;
    currentTag.end = end;
    currentTag.closed = closed;
    currentTag = undefined;
    lastAttribute = undefined;
  };

  let token: TokenType;
  while ((token = scanner.scan()) !== TokenType.EOS) {
    const start = scanner.getTokenOffset();
    const end = scanner.getTokenEnd();

    if (rawTextTag) {
      if (token === TokenType.EndTag && masked.slice(start, end).toLowerCase() === rawTextTag) {
        rawTextEndSeen = true;
      } else if (token === TokenType.EndTagClose && rawTextEndSeen) {
        rawTextTag = undefined;
        rawTextEndSeen = false;
      }
      continue;
    }

    switch (token) {
      case TokenType.StartTagOpen: {
        if (currentTag) finishTag(start, false);
        currentTag = {
          name: '',
          lowerName: '',
          nameRange: { start, end },
          openStart: start,
          end: text.length,
          closed: false,
          attributes: [],
        };
        tags.push(currentTag);
        lastAttribute = undefined;
        break;
      }
      case TokenType.StartTag: {
        if (currentTag) {
          currentTag.name = masked.slice(start, end);
          currentTag.lowerName = currentTag.name.toLowerCase();
          currentTag.nameRange = { start, end };
        }
        break;
      }
      case TokenType.AttributeName: {
        if (!currentTag) break;
        const name = masked.slice(start, end);
        const attribute: AttributeInfo = {
          name,
          lowerName: name.toLowerCase(),
          nameRange: { start, end },
          fullRange: { start, end },
          startTag: currentTag,
        };
        currentTag.attributes.push(attribute);
        attributes.push(attribute);
        lastAttribute = attribute;
        break;
      }
      case TokenType.DelimiterAssign: {
        if (lastAttribute) {
          lastAttribute.assignEnd = end;
          lastAttribute.fullRange.end = Math.max(lastAttribute.fullRange.end, end);
        }
        break;
      }
      case TokenType.AttributeValue: {
        if (lastAttribute) {
          const value = parseValueToken(masked, start, end);
          lastAttribute.value = value;
          lastAttribute.fullRange.end = Math.max(lastAttribute.fullRange.end, end);
        }
        break;
      }
      case TokenType.StartTagClose:
      case TokenType.StartTagSelfClose: {
        if (currentTag) {
          const isRawText = token === TokenType.StartTagClose && RAW_TEXT_TAGS.has(currentTag.lowerName);
          const tagName = currentTag.lowerName;
          finishTag(end, true);
          if (isRawText) {
            rawTextTag = tagName;
            rawTextEndSeen = false;
          }
        }
        break;
      }
      default:
        break;
    }
  }
  if (currentTag) finishTag(text.length, false);

  return { text, masked, maskedRanges: ranges, tags, attributes };
}

export function isMaskedOffset(analysis: Analysis, offset: number): boolean {
  const ranges = analysis.maskedRanges;
  let low = 0;
  let high = ranges.length - 1;
  while (low <= high) {
    const mid = (low + high) >> 1;
    const range = ranges[mid];
    if (offset <= range.start) high = mid - 1;
    else if (offset >= range.end) low = mid + 1;
    else return true;
  }
  return false;
}

export function findStartTagAt(analysis: Analysis, offset: number): StartTagInfo | undefined {
  for (let i = analysis.tags.length - 1; i >= 0; i--) {
    const tag = analysis.tags[i];
    if (offset >= tag.openStart && offset <= tag.end) return tag;
  }
  return undefined;
}

export interface AttributeNameContext {
  kind: 'attribute-name';
  prefix: string;
  /** Range replaced by a completion. Zero-length at an insertion point. */
  range: OffsetRange;
  insertionPoint: boolean;
  startTag: StartTagInfo;
}

export interface AttributeValueContext {
  kind: 'attribute-value';
  attr: AttributeInfo;
  quote: '"' | "'" | null;
  contentStart: number;
  contentEnd: number;
  startTag: StartTagInfo;
}

export type CursorContext = AttributeNameContext | AttributeValueContext;

export function getCursorContext(analysis: Analysis, offset: number): CursorContext | undefined {
  if (isMaskedOffset(analysis, offset)) return undefined;
  const tag = findStartTagAt(analysis, offset);
  if (!tag) return undefined;

  // Cursor inside an attribute value (including quotes boundaries).
  for (const attr of tag.attributes) {
    const value = attr.value;
    if (!value) continue;
    if (offset >= value.contentStart && offset <= value.contentEnd) {
      return {
        kind: 'attribute-value',
        attr,
        quote: value.quote,
        contentStart: value.contentStart,
        contentEnd: value.contentEnd,
        startTag: tag,
      };
    }
  }

  // Cursor after `=` when no value token exists yet.
  for (const attr of tag.attributes) {
    if (attr.value || attr.assignEnd === undefined) continue;
    if (offset < attr.assignEnd || offset > tag.end) continue;
    const between = analysis.masked.slice(attr.assignEnd, offset);
    if (/^\s*$/.test(between)) {
      return {
        kind: 'attribute-value',
        attr,
        quote: null,
        contentStart: offset,
        contentEnd: offset,
        startTag: tag,
      };
    }
  }

  // Cursor inside an existing attribute name.
  for (const attr of tag.attributes) {
    if (offset > attr.nameRange.start && offset <= attr.nameRange.end) {
      return {
        kind: 'attribute-name',
        prefix: analysis.masked.slice(attr.nameRange.start, offset),
        range: { start: attr.nameRange.start, end: attr.nameRange.end },
        insertionPoint: false,
        startTag: tag,
      };
    }
  }

  // Cursor at an attribute boundary inside the start tag.
  if (offset < tag.nameRange.end) return undefined;
  const charBefore = analysis.masked[offset - 1] ?? '';
  const atAttributeStart = tag.attributes.some((attr) => offset === attr.nameRange.start);
  if (atAttributeStart || /\s/.test(charBefore)) {
    const nextNonWhitespace = analysis.masked.slice(offset).match(/^\s*(.)/)?.[1];
    if (nextNonWhitespace === '=') return undefined;
    return {
      kind: 'attribute-name',
      prefix: '',
      range: { start: offset, end: offset },
      insertionPoint: true,
      startTag: tag,
    };
  }
  return undefined;
}
