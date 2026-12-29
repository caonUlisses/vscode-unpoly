import { getCursorContext, type Analysis, type AttributeValueContext } from './analysis';
import { catalog, documentedOnDirectives, getDirective, getSelectorDoc, isUpAttributeName } from './catalog';
import { directiveMarkdown, selectorMarkdown, valueHintMarkdown, valueVariantMarkdown } from './markdown';
import type { CoreHover } from './types';
import { ANIMATION_VALUES, LAYER_FIRST_LEVEL, LAYER_MODES, VALUE_SPECS, type ValueHint, type ValueSpec } from './values';
import { valueWordAt } from './valueWord';

function wildcardOnHover(): string {
  const documented = documentedOnDirectives()
    .sort()
    .map((name) => `\`${name}\``)
    .join(', ');
  return [
    '**`up-on-…`**',
    'Runs a JavaScript callback for a Unpoly lifecycle event. The suffix names the event, e.g. `up-on-loaded` or `up-on-finished`.',
    documented ? `Documented callbacks: ${documented}` : '',
    '[Documentation](https://unpoly.com/learn/scripting)',
  ]
    .filter(Boolean)
    .join('\n\n');
}

function hoverAttributeName(analysis: Analysis, offset: number): CoreHover | undefined {
  const context = getCursorContext(analysis, offset);
  if (!context || context.kind !== 'attribute-name' || context.insertionPoint) return undefined;
  const name = analysis.masked.slice(context.range.start, context.range.end);
  const lower = name.toLowerCase();
  if (!isUpAttributeName(lower)) return undefined;
  const doc = getDirective(lower);
  if (doc) {
    return { markdown: directiveMarkdown(doc), range: context.range };
  }
  if (/^up-on-/.test(lower)) {
    return { markdown: wildcardOnHover(), range: context.range };
  }
  return undefined;
}

function wordMode(spec: ValueSpec): 'selector' | 'layer' | 'enum' {
  if (spec.kind === 'layer') return 'layer';
  if (spec.selector) return 'selector';
  return 'enum';
}

function findHint(spec: ValueSpec, word: string): ValueHint | undefined {
  const lower = word.toLowerCase();
  const hints = spec.kind === 'layer' ? [...LAYER_FIRST_LEVEL, ...LAYER_MODES] : spec.values;
  return hints.find((hint) => hint.label.toLowerCase() === lower);
}

function hoverMotionValue(
  attrName: string,
  spec: ValueSpec,
  wordInfo: ReturnType<typeof valueWordAt>,
  offset: number,
): CoreHover | undefined {
  const word = wordInfo.prefix;
  if (spec.kind === 'transition' && word.includes('/')) {
    const offsetInWord = Math.min(Math.max(offset - wordInfo.range.start, 0), word.length);
    const parts = word.split('/');
    let position = 0;
    let segmentStart = 0;
    let segment = parts[parts.length - 1];
    for (let i = 0; i < parts.length; i++) {
      const start = position;
      const end = start + parts[i].length;
      if (offsetInWord <= end || i === parts.length - 1) {
        segmentStart = start;
        segment = parts[i];
        break;
      }
      position = end + 1;
    }
    const hint = ANIMATION_VALUES.find((candidate) => candidate.label.toLowerCase() === segment.toLowerCase());
    if (!hint?.description) return undefined;
    return {
      markdown: valueHintMarkdown(attrName, word, hint.description),
      range: { start: wordInfo.range.start + segmentStart, end: wordInfo.range.start + segmentStart + segment.length },
    };
  }
  const hint = findHint(spec, word);
  if (hint?.description) {
    return { markdown: valueHintMarkdown(attrName, hint.label, hint.description), range: wordInfo.range };
  }
  return undefined;
}

function hoverAttributeValue(analysis: Analysis, context: AttributeValueContext, offset: number): CoreHover | undefined {
  const attrName = context.attr.lowerName;
  if (!isUpAttributeName(attrName)) return undefined;
  const spec = VALUE_SPECS[attrName];
  if (!spec) return undefined;

  const wordInfo = valueWordAt(analysis, context, wordMode(spec), offset);
  const word = wordInfo.prefix;
  if (!word) return undefined;

  if (spec.kind === 'transition' || spec.kind === 'animation') {
    return hoverMotionValue(attrName, spec, wordInfo, offset);
  }

  if (spec.selector && word.startsWith(':')) {
    const selector = getSelectorDoc(word);
    if (selector) return { markdown: selectorMarkdown(selector), range: wordInfo.range };
  }

  const variants = catalog.valueVariants[attrName];
  const variant = variants?.find((candidate) => candidate.value.toLowerCase() === word.toLowerCase());
  if (variant) {
    return { markdown: valueVariantMarkdown(attrName, variant), range: wordInfo.range };
  }

  if (spec.kind === 'layer') {
    const lower = word.toLowerCase();
    if (lower === 'new') {
      return {
        markdown: valueHintMarkdown('up-layer', 'new', 'Open a new overlay. Append an overlay mode such as modal, drawer, popup or cover.'),
        range: wordInfo.range,
      };
    }
  }

  const hint = findHint(spec, word);
  if (hint?.description) {
    return { markdown: valueHintMarkdown(attrName, hint.label, hint.description), range: wordInfo.range };
  }
  return undefined;
}

export function getHover(analysis: Analysis, offset: number): CoreHover | undefined {
  const context = getCursorContext(analysis, offset);
  if (!context) return undefined;
  if (context.kind === 'attribute-name') return hoverAttributeName(analysis, offset);
  return hoverAttributeValue(analysis, context, offset);
}
