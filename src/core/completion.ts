import {
  getCursorContext,
  type Analysis,
  type AttributeNameContext,
  type AttributeValueContext,
} from './analysis';
import { catalog, isUpAttributeName } from './catalog';
import { directiveMarkdown, selectorMarkdown, valueHintMarkdown } from './markdown';
import type { CompletionOptions, CoreCompletion, OffsetRange } from './types';
import { ANIMATION_VALUES, LAYER_FIRST_LEVEL, LAYER_MODES, VALUE_SPECS, type ValueHint, type ValueSpec } from './values';
import { currentValueWord } from './valueWord';

const POPULAR_DIRECTIVES = [
  'up-follow',
  'up-target',
  'up-submit',
  'up-layer',
  'up-mode',
  'up-defer',
  'up-poll',
  'up-hungry',
  'up-instant',
  'up-preload',
  'up-validate',
  'up-autosubmit',
  'up-switch',
  'up-watch',
  'up-history',
  'up-method',
  'up-transition',
  'up-data',
  'up-href',
  'up-confirm',
  'up-focus',
  'up-scroll',
  'up-placeholder',
  'up-preview',
  'up-size',
  'up-position',
];

const POPULAR_RANK = new Map(POPULAR_DIRECTIVES.map((name, index) => [name, index]));

function directiveSortText(name: string): string {
  const rank = POPULAR_RANK.get(name);
  return rank === undefined ? `5${name}` : `0${String(rank).padStart(2, '0')}`;
}

function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}

function trailingSpaceNeeded(analysis: Analysis, range: OffsetRange): boolean {
  if (range.start !== range.end) return false;
  const next = analysis.text[range.end];
  if (next === undefined) return false;
  return !/\s/.test(next) && next !== '>' && next !== '/' && next !== '=';
}

function completeDirectiveName(
  analysis: Analysis,
  context: AttributeNameContext,
  options: CompletionOptions,
): CoreCompletion[] | undefined {
  const prefix = context.prefix;
  const lowerPrefix = prefix.toLowerCase();
  if (lowerPrefix === '' && !options.explicitInvocation) return undefined;
  if (lowerPrefix !== '' && !lowerPrefix.startsWith('up-')) {
    if (!(options.explicitInvocation && 'up-'.startsWith(lowerPrefix))) return undefined;
  }

  const existing = new Set(context.startTag.attributes.map((attr) => attr.lowerName));
  const editingName = context.insertionPoint
    ? undefined
    : analysis.masked.slice(context.range.start, context.range.end).toLowerCase();
  const needsSpace = trailingSpaceNeeded(analysis, context.range);
  const assignAfter = /^\s*=/.test(analysis.masked.slice(context.range.end));

  const items: CoreCompletion[] = [];
  for (const doc of Object.values(catalog.directives)) {
    if (!doc.name.startsWith(lowerPrefix)) continue;
    if (existing.has(doc.name) && doc.name !== editingName) continue;

    const useSnippet = options.snippets && !doc.flag && !assignAfter;
    let insertText = useSnippet ? `${doc.name}="$1"` : doc.name;
    if (needsSpace) insertText += ' ';

    items.push({
      label: doc.name,
      kind: 'directive',
      detail: truncate(doc.summary, 140),
      documentation: directiveMarkdown(doc, { compact: true }),
      insertText,
      isSnippet: useSnippet,
      replace: context.range,
      filterText: doc.name,
      sortText: directiveSortText(doc.name),
    });
  }
  return items.length > 0 ? items : undefined;
}

export function collectDocumentSymbols(analysis: Analysis): { ids: string[]; classes: string[] } {
  const ids = new Set<string>();
  const classes = new Set<string>();
  for (const tag of analysis.tags) {
    for (const attr of tag.attributes) {
      const value = attr.value?.content ?? '';
      if (attr.lowerName === 'id') {
        const id = value.trim();
        if (/^[A-Za-z_][A-Za-z0-9_-]*$/.test(id)) ids.add(id);
      } else if (attr.lowerName === 'class') {
        for (const token of value.split(/\s+/)) {
          if (/^[A-Za-z_-][A-Za-z0-9_-]*$/.test(token)) classes.add(token);
        }
      }
    }
  }
  return { ids: [...ids].sort(), classes: [...classes].sort() };
}

function valueInsertText(label: string, quote: '"' | "'" | null): string {
  if (quote === null && /\s/.test(label)) return `"${label}"`;
  return label;
}

function hintCompletion(
  attrName: string,
  hint: ValueHint,
  quote: '"' | "'" | null,
  range: OffsetRange,
  options: { kind: CoreCompletion['kind']; sortText?: string; detail?: string; fullValue?: string },
): CoreCompletion {
  return {
    label: hint.label,
    kind: options.kind,
    detail: options.detail ?? hint.description,
    documentation: optionDocumentation(attrName, hint, options.fullValue),
    insertText: valueInsertText(hint.label, quote),
    isSnippet: false,
    replace: range,
    filterText: hint.label,
    sortText: options.sortText ?? hint.label,
  };
}

function optionDocumentation(attrName: string, hint: ValueHint, fullValue = hint.label): string | undefined {
  if (!hint.description) return undefined;
  return valueHintMarkdown(attrName, fullValue, hint.description);
}

function completeLayerValue(
  analysis: Analysis,
  context: AttributeValueContext,
  offset: number,
): CoreCompletion[] | undefined {
  const word = currentValueWord(analysis, context, 'layer', offset);
  const before = analysis.masked
    .slice(context.contentStart, word.range.start)
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const prefixLower = word.prefix.toLowerCase();

  let hints: ValueHint[];
  if (before.length === 0) {
    hints = LAYER_FIRST_LEVEL;
  } else if (before.length === 1 && before[0].toLowerCase() === 'new') {
    hints = LAYER_MODES;
  } else {
    return undefined;
  }

  const items = hints
    .map((hint, index) => ({ hint, index }))
    .filter(({ hint }) => hint.label.toLowerCase().startsWith(prefixLower))
    .map(({ hint, index }) =>
      hintCompletion('up-layer', hint, context.quote, word.range, {
        kind: 'value',
        sortText: `0${String(index).padStart(2, '0')}`,
      }),
    );
  return items.length > 0 ? items : undefined;
}

function completeSelectorValue(
  analysis: Analysis,
  context: AttributeValueContext,
  offset: number,
  options: CompletionOptions,
): CoreCompletion[] | undefined {
  const attrName = context.attr.lowerName;
  const spec = VALUE_SPECS[attrName];
  if (!spec) return undefined;
  const word = currentValueWord(analysis, context, 'selector', offset);
  const prefix = word.prefix;
  const prefixLower = prefix.toLowerCase();
  const items: CoreCompletion[] = [];

  if (spec.values.length > 0 && !prefix.startsWith('#') && !prefix.startsWith('.') && !prefix.startsWith(':')) {
    for (const [index, hint] of spec.values.entries()) {
      if (!hint.label.toLowerCase().startsWith(prefixLower)) continue;
      items.push(
        hintCompletion(attrName, hint, context.quote, word.range, {
          kind: 'value',
          sortText: `0${String(index).padStart(2, '0')}`,
        }),
      );
    }
  }

  if (prefix === '' || prefix.startsWith(':')) {
    for (const selector of Object.values(catalog.selectors)) {
      if (!selector.name.toLowerCase().startsWith(prefixLower)) continue;
      items.push({
        label: selector.name,
        kind: 'selector',
        detail: truncate(selector.summary, 140),
        documentation: selectorMarkdown(selector),
        insertText: selector.name,
        isSnippet: false,
        replace: word.range,
        filterText: selector.name,
        sortText: `2${selector.name}`,
      });
    }
  }

  if (options.selectorSymbols && (prefix === '' || prefix.startsWith('#') || prefix.startsWith('.'))) {
    const symbols = collectDocumentSymbols(analysis);
    if (prefix === '' || prefix.startsWith('#')) {
      for (const id of symbols.ids) {
        const label = `#${id}`;
        if (!label.toLowerCase().startsWith(prefixLower)) continue;
        items.push({
          label,
          kind: 'symbol',
          detail: 'ID in this document',
          insertText: label,
          isSnippet: false,
          replace: word.range,
          filterText: label,
          sortText: `3${label}`,
        });
      }
    }
    if (prefix === '' || prefix.startsWith('.')) {
      for (const className of symbols.classes) {
        const label = `.${className}`;
        if (!label.toLowerCase().startsWith(prefixLower)) continue;
        items.push({
          label,
          kind: 'symbol',
          detail: 'Class in this document',
          insertText: label,
          isSnippet: false,
          replace: word.range,
          filterText: label,
          sortText: `3${label}`,
        });
      }
    }
  }

  return items.length > 0 ? items : undefined;
}

function completeMotionValue(
  analysis: Analysis,
  context: AttributeValueContext,
  offset: number,
  spec: ValueSpec,
): CoreCompletion[] | undefined {
  const attrName = context.attr.lowerName;
  const word = currentValueWord(analysis, context, 'enum', offset);
  const prefix = word.prefix;
  const prefixLower = prefix.toLowerCase();

  if (spec.kind === 'transition') {
    const slash = prefix.lastIndexOf('/');
    if (slash !== -1) {
      const base = prefix.slice(0, slash);
      if (base === '' || base.includes('/')) return undefined;
      const suffixPrefix = prefix.slice(slash + 1).toLowerCase();
      const suffixRange: OffsetRange = { start: word.range.start + slash + 1, end: word.range.end };
      const items = ANIMATION_VALUES
        .map((hint, index) => ({ hint, index }))
        .filter(({ hint }) => hint.label.toLowerCase().startsWith(suffixPrefix))
        .map(({ hint, index }) =>
          hintCompletion(attrName, hint, context.quote, suffixRange, {
            kind: 'value',
            sortText: `0${String(index).padStart(2, '0')}`,
            fullValue: `${base}/${hint.label}`,
          }),
        );
      return items.length > 0 ? items : undefined;
    }
  }

  const items = spec.values
    .map((hint, index) => ({ hint, index }))
    .filter(({ hint }) => hint.label.toLowerCase().startsWith(prefixLower))
    .map(({ hint, index }) =>
      hintCompletion(attrName, hint, context.quote, word.range, {
        kind: 'value',
        sortText: `0${String(index).padStart(2, '0')}`,
      }),
    );
  return items.length > 0 ? items : undefined;
}

function completeValue(
  analysis: Analysis,
  context: AttributeValueContext,
  offset: number,
  options: CompletionOptions,
): CoreCompletion[] | undefined {
  const attrName = context.attr.lowerName;
  if (!isUpAttributeName(attrName)) return undefined;
  const spec = VALUE_SPECS[attrName];
  if (!spec) return undefined;

  if (spec.kind === 'layer') return completeLayerValue(analysis, context, offset);
  if (spec.kind === 'transition' || spec.kind === 'animation') {
    return completeMotionValue(analysis, context, offset, spec);
  }
  if (spec.selector) return completeSelectorValue(analysis, context, offset, options);

  const word = currentValueWord(analysis, context, 'enum', offset);
  const prefixLower = word.prefix.toLowerCase();
  const items = spec.values
    .map((hint, index) => ({ hint, index }))
    .filter(({ hint }) => hint.label.toLowerCase().startsWith(prefixLower))
    .map(({ hint, index }) =>
      hintCompletion(attrName, hint, context.quote, word.range, {
        kind: 'value',
        sortText: `0${String(index).padStart(2, '0')}`,
      }),
    );
  return items.length > 0 ? items : undefined;
}

export function getCompletions(analysis: Analysis, offset: number, options: CompletionOptions): CoreCompletion[] | undefined {
  const context = getCursorContext(analysis, offset);
  if (!context) return undefined;
  if (context.kind === 'attribute-name') return completeDirectiveName(analysis, context, options);
  return completeValue(analysis, context, offset, options);
}
