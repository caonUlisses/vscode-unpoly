import { describe, expect, it } from 'vitest';
import {
  analyze,
  getCursorContext,
  isMaskedOffset,
  type AttributeValueContext,
} from '../src/core/analysis';
import { maskTemplates } from '../src/core/templateMask';
import { analyzeFixture } from './helpers';

describe('template masking', () => {
  it('preserves length, newlines and offsets', () => {
    const source = '<a href="<%= path %>"\n   up-target=".x">{{ value }}</a>';
    const { masked, ranges } = maskTemplates(source);
    expect(masked.length).toBe(source.length);
    expect(masked.split('\n').length).toBe(source.split('\n').length);
    expect(masked).not.toContain('<%= path %>');
    expect(masked).not.toContain('{{ value }}');
    expect(masked).toContain('up-target=".x"');
    expect(ranges.length).toBe(2);
    expect(isMaskedOffset({ text: source, masked, maskedRanges: ranges, tags: [], attributes: [] }, source.indexOf('path'))).toBe(true);
    expect(isMaskedOffset({ text: source, masked, maskedRanges: ranges, tags: [], attributes: [] }, source.indexOf('up-target'))).toBe(false);
  });

  it('masks ERB expressions inside and outside tags but keeps HTML attributes', () => {
    const analysis = analyze('<div <%= css_class %> up-target="<%= selector %>" up-follow></div>');
    expect(analysis.attributes.map((attr) => attr.lowerName)).toEqual(['up-target', 'up-follow']);
    const target = analysis.attributes[0];
    expect(target.value?.contentStart).toBeTruthy();
    expect(analysis.masked.slice(target.value!.contentStart, target.value!.contentEnd).trim()).toBe('');
  });

  it('masks FreeMarker directives and interpolations while scanning inner HTML', () => {
    const analysis = analyze(
      '<#if user><div up-poll up-target="${ target }">Hi ${user.name}</div></#if>[#if show]<span up-hungry></span>[/#if]',
    );
    expect(analysis.attributes.map((attr) => attr.lowerName)).toEqual(['up-poll', 'up-target', 'up-hungry']);
  });

  it('masks Blade directive calls, comments and @php blocks but scans HTML inside @if blocks', () => {
    const analysis = analyze(
      '@if($show)<button up-accept @class(["a" => $x])>Ok</button>@endif{{-- <div up-bad> --}}@php $x = "<div up-bad>"; @endphp<div up-poll>',
    );
    expect(analysis.attributes.map((attr) => attr.lowerName)).toEqual(['up-accept', 'up-poll']);
  });

  it('masks Django comment blocks and template expressions', () => {
    const analysis = analyze(
      '{% comment %}<div up-bad>{% endcomment %}{% if x %}<div up-poll>{{ label }}</div>{% endif %}{# <div up-bad> #}',
    );
    expect(analysis.attributes.map((attr) => attr.lowerName)).toEqual(['up-poll']);
  });

  it('masks Handlebars comments and expressions while scanning block bodies', () => {
    const analysis = analyze(
      '{{!-- <div up-bad> --}}{{#if x}}<div up-target="{{ url }}" up-follow>{{name}}</div>{{/if}}',
    );
    expect(analysis.attributes.map((attr) => attr.lowerName)).toEqual(['up-target', 'up-follow']);
  });

  it('masks raw-text elements and PHP blocks', () => {
    const analysis = analyze(
      '<script>const x = "<div up-bad>";</script><style>.x{content:"<div up-bad>"}</style><textarea><div up-bad></textarea><title><div up-bad></title><?php echo "<div up-bad>"; ?><div up-poll></div>',
    );
    expect(analysis.attributes.map((attr) => attr.lowerName)).toEqual(['up-poll']);
  });

  it('does not let a script or textarea inside an HTML comment mask the rest of the document', () => {
    const analysis = analyze('<!-- <script> --><!-- <textarea> --><div up-poll></div>');
    expect(analysis.attributes.map((attr) => attr.lowerName)).toEqual(['up-poll']);

    const split = analyze('<script>const marker = "<!--";</script><div up-poll></div>');
    expect(split.attributes.map((attr) => attr.lowerName)).toEqual(['up-poll']);
  });

  it('ignores HTML comments and text outside tags', () => {
    const analysis = analyze('<!-- <div up-bad> --><p>up-bad text</p></div><div up-poll>');
    expect(analysis.attributes.map((attr) => attr.lowerName)).toEqual(['up-poll']);
  });
});

describe('analysis', () => {
  it('parses start tags, attributes and values', () => {
    const analysis = analyze('<div class="x" up-target=".foo" up-follow hidden>');
    expect(analysis.tags).toHaveLength(1);
    const tag = analysis.tags[0];
    expect(tag.name).toBe('div');
    expect(tag.closed).toBe(true);
    expect(tag.attributes.map((attr) => attr.name)).toEqual(['class', 'up-target', 'up-follow', 'hidden']);

    const target = tag.attributes[1];
    expect(target.value?.content).toBe('.foo');
    expect(target.value?.quote).toBe('"');
    expect(target.value?.contentStart).toBe('<div class="x" up-target="'.length);
    expect(target.fullRange).toEqual({ start: 15, end: 31 });
  });

  it('parses unquoted, empty and unclosed values', () => {
    const analysis = analyze('<a up-target=.foo up-follow="" up-href="/x');
    const [target, follow, href] = analysis.attributes;
    expect(target.value?.content).toBe('.foo');
    expect(target.value?.quote).toBeNull();
    expect(follow.value?.content).toBe('');
    expect(follow.value?.closed).toBe(true);
    expect(href.value?.closed).toBe(false);
    expect(analysis.tags[0].closed).toBe(false);
    expect(analysis.tags[0].end).toBe(analysis.text.length);
  });

  it('handles removed/unclosed attributes at EOF', () => {
    const analysis = analyze('<div\n  up-t');
    expect(analysis.attributes).toHaveLength(1);
    expect(analysis.attributes[0].name).toBe('up-t');
  });

  it('finds attribute-name contexts', () => {
    const mid = analyzeFixture('<a href="/" up-t|arget=".x">');
    const midContext = getCursorContext(mid.analysis, mid.offset);
    expect(midContext).toMatchObject({ kind: 'attribute-name', prefix: 'up-t', insertionPoint: false });
    if (midContext?.kind === 'attribute-name') {
      expect(midContext.range).toEqual({ start: 12, end: 21 });
    }

    const empty = analyzeFixture('<div |class="x">');
    const emptyContext = getCursorContext(empty.analysis, empty.offset);
    expect(emptyContext).toMatchObject({ kind: 'attribute-name', prefix: '', insertionPoint: true });
    if (emptyContext?.kind === 'attribute-name') {
      expect(emptyContext.range).toEqual({ start: 5, end: 5 });
    }

    const noSpace = analyzeFixture('<div| class="x">');
    expect(getCursorContext(noSpace.analysis, noSpace.offset)).toBeUndefined();
  });

  it('finds attribute-value contexts, including empty and pending values', () => {
    const inside = analyzeFixture('<a up-method="g|et">');
    const insideContext = getCursorContext(inside.analysis, inside.offset) as AttributeValueContext;
    expect(insideContext.kind).toBe('attribute-value');
    expect(insideContext.attr.lowerName).toBe('up-method');
    expect(insideContext.quote).toBe('"');
    expect(inside.analysis.masked.slice(insideContext.contentStart, insideContext.contentEnd)).toBe('get');

    const emptyQuoted = analyzeFixture('<a up-target="|">');
    const emptyContext = getCursorContext(emptyQuoted.analysis, emptyQuoted.offset) as AttributeValueContext;
    expect(emptyContext.kind).toBe('attribute-value');
    expect(emptyContext.contentStart).toBe(emptyQuoted.offset);
    expect(emptyContext.contentEnd).toBe(emptyQuoted.offset);

    const pending = analyzeFixture('<a up-target=|>');
    const pendingContext = getCursorContext(pending.analysis, pending.offset) as AttributeValueContext;
    expect(pendingContext.kind).toBe('attribute-value');
    expect(pendingContext.quote).toBeNull();
    expect(pendingContext.contentStart).toBe(pending.offset);

    const pendingSpace = analyzeFixture('<a up-target= |>');
    const pendingSpaceContext = getCursorContext(pendingSpace.analysis, pendingSpace.offset) as AttributeValueContext;
    expect(pendingSpaceContext.kind).toBe('attribute-value');
    expect(pendingSpaceContext.quote).toBeNull();
    expect(pendingSpaceContext.contentStart).toBe(pendingSpace.offset);
  });

  it('returns no context inside masked template expressions, comments, raw text or end tags', () => {
    for (const input of [
      '<a up-target="<%= |x %>">',
      '<!-- <div up-|bad> -->',
      '<script>const x = "<div up-|bad>";</script>',
      '</div up-|bad>',
      'up-|text',
    ]) {
      const { analysis, offset } = analyzeFixture(input);
      expect(getCursorContext(analysis, offset), input).toBeUndefined();
    }
  });
});
