import { describe, expect, it } from 'vitest';
import { complete } from './helpers';

describe('directive name completion', () => {
  it('suggests up-* attributes inside a start tag after typing up-', () => {
    const result = complete('<div up-|');
    expect(result.items).toBeDefined();
    expect(result.labels).toContain('up-target');
    expect(result.labels).toContain('up-follow');
    expect(result.labels).toContain('up-poll');
    expect(result.labels.every((label) => label.startsWith('up-'))).toBe(true);

    const target = result.items!.find((item) => item.label === 'up-target')!;
    expect(target.kind).toBe('directive');
    expect(target.insertText).toBe('up-target="$1"');
    expect(target.isSnippet).toBe(true);
    expect(target.replace).toEqual({ start: 5, end: 8 });
    expect(target.detail).toContain('target selector');
    expect(target.documentation).toContain('[Documentation](https://unpoly.com/api/up-follow#up-target)');

    const follow = result.items!.find((item) => item.label === 'up-follow')!;
    expect(follow.insertText).toBe('up-follow');
    expect(follow.isSnippet).toBe(false);
  });

  it('filters by the typed prefix', () => {
    const result = complete('<a href="/" up-ta|');
    expect(result.labels).toEqual(['up-target']);
    const transition = complete('<a href="/" up-t|');
    expect(transition.labels).toEqual(
      expect.arrayContaining(['up-target', 'up-time', 'up-timeout', 'up-title', 'up-transition']),
    );
    expect(transition.labels).not.toContain('up-follow');
  });

  it('sorts popular directives before others', () => {
    const result = complete('<div up-|');
    const target = result.items!.find((item) => item.label === 'up-target')!;
    const time = result.items!.find((item) => item.label === 'up-time')!;
    expect(target.sortText! < time.sortText!).toBe(true);
  });

  it('does not interfere with other attributes or return results outside tags', () => {
    expect(complete('<div cl|').items).toBeUndefined();
    expect(complete('up-t|').items).toBeUndefined();
    expect(complete('<!-- <div up-t| -->').items).toBeUndefined();
    expect(complete('<script>const x = "<div up-t|";</script>').items).toBeUndefined();
    expect(complete('<div class="up-t|">').items).toBeUndefined();
    expect(complete('</div up-t|>').items).toBeUndefined();
  });

  it('requires an explicit invocation when the typed prefix is empty', () => {
    expect(complete('<div |').items).toBeUndefined();
    expect(complete('<div |', { explicitInvocation: true }).labels).toContain('up-target');
    expect(complete('<div u|').items).toBeUndefined();
    expect(complete('<div u|', { explicitInvocation: true }).labels).toContain('up-target');
  });

  it('skips attributes that already exist on the element', () => {
    const result = complete('<div up-target=".x" |class="y">', { explicitInvocation: true });
    expect(result.labels).not.toContain('up-target');
    expect(result.labels).toContain('up-follow');
    // Editing the existing attribute name itself still offers that attribute.
    const editing = complete('<div up-t|arget=".x" class="y">', { explicitInvocation: true });
    expect(editing.labels).toContain('up-target');
    expect(editing.labels).toContain('up-time');
  });

  it('does not add a value snippet when an = sign follows the attribute name', () => {
    const beforeAssign = complete('<div up-tar|=".x">');
    expect(beforeAssign.items).toHaveLength(1);
    expect(beforeAssign.items![0].insertText).toBe('up-target');
    expect(beforeAssign.items![0].isSnippet).toBe(false);
    expect(beforeAssign.items![0].replace).toEqual({ start: 5, end: 11 });

    const midToken = complete('<div up-t|arget=".x">');
    const target = midToken.items!.find((item) => item.label === 'up-target')!;
    expect(target.insertText).toBe('up-target');
    expect(target.isSnippet).toBe(false);
    expect(target.replace).toEqual({ start: 5, end: 14 });
  });

  it('adds a trailing space when inserting before an existing attribute', () => {
    const result = complete('<div |class="x">', { explicitInvocation: true });
    const target = result.items!.find((item) => item.label === 'up-target')!;
    expect(target.replace).toEqual({ start: 5, end: 5 });
    expect(target.insertText).toBe('up-target="$1" ');
    const follow = result.items!.find((item) => item.label === 'up-follow')!;
    expect(follow.insertText).toBe('up-follow ');
  });

  it('respects the snippets setting', () => {
    const result = complete('<div up-t|', { snippets: false });
    const target = result.items!.find((item) => item.label === 'up-target')!;
    expect(target.insertText).toBe('up-target');
    expect(target.isSnippet).toBe(false);
  });

  it('offers documented up-on-* callbacks', () => {
    const result = complete('<div up-on-l|');
    expect(result.labels).toEqual(expect.arrayContaining(['up-on-loaded']));
    expect(result.labels).not.toContain('up-on-unknown-event');
  });
});

describe('value completion', () => {
  it('suggests static enum values', () => {
    const method = complete('<a up-method="|">');
    expect(method.labels).toEqual(['get', 'post', 'put', 'patch', 'delete']);
    expect(method.items![0].kind).toBe('value');
    expect(method.items![0].documentation).toContain('GET');
    expect(method.items![0].replace).toEqual({ start: 14, end: 14 });

    const partial = complete('<a up-method="p|">');
    expect(partial.labels).toEqual(['post', 'put', 'patch']);
    expect(partial.items![0].replace).toEqual({ start: 14, end: 15 });

    expect(complete('<a up-history="|">').labels).toEqual(['auto', 'true', 'false']);
    expect(complete('<a up-fixed="t|">').labels).toEqual(['top']);
    expect(complete('<a up-size="|">').labels).toEqual(['small', 'medium', 'large', 'full', 'grow']);
    expect(complete('<a up-watch-event="input, |">').labels).toEqual(['input', 'change', 'blur']);
  });

  it('suggests up-layer stacking modes and overlay modes', () => {
    const first = complete('<a up-layer="|">');
    expect(first.labels).toEqual(['new', 'swap', 'shatter', 'new modal', 'new drawer', 'new popup', 'new cover']);
    expect(first.items![0].kind).toBe('value');

    const afterNew = complete('<a up-layer="new |">');
    expect(afterNew.labels).toEqual(['modal', 'drawer', 'popup', 'cover']);
    expect(afterNew.items![0].detail).toContain('backdrop');

    const partialMode = complete('<a up-layer="new m|">');
    expect(partialMode.labels).toEqual(['modal']);

    expect(complete('<a up-layer="swap |">').items).toBeUndefined();
    expect(complete('<a up-layer="new modal |">').items).toBeUndefined();
  });

  it('suggests transition values and compound animations', () => {
    const transitions = complete('<a up-transition="|">');
    expect(transitions.labels).toEqual(['cross-fade', 'move-up', 'move-down', 'move-left', 'move-right', 'none', 'false']);
    expect(transitions.items![0].kind).toBe('value');
    expect(transitions.items![0].documentation).toContain('Fades out the old element');

    expect(complete('<a up-transition="move-l|">').labels).toEqual(['move-left']);
    expect(complete('<a up-transition="move-|">').labels).toEqual(['move-up', 'move-down', 'move-left', 'move-right']);

    const compound = complete('<a up-transition="move-to-bottom/|">');
    expect(compound.labels).toEqual([
      'fade-in',
      'fade-out',
      'move-to-top',
      'move-from-top',
      'move-to-bottom',
      'move-from-bottom',
      'move-to-left',
      'move-from-left',
      'move-to-right',
      'move-from-right',
      'none',
      'false',
    ]);
    const fade = compound.items!.find((item) => item.label === 'fade-in')!;
    const slashIndex = compound.analysis.text.indexOf('/');
    expect(fade.replace).toEqual({ start: slashIndex + 1, end: slashIndex + 1 });
    expect(fade.insertText).toBe('fade-in');
    expect(fade.documentation).toContain('up-transition=move-to-bottom/fade-in');
    expect(fade.documentation).toContain('Fades the element in');

    const partialCompound = complete('<a up-transition="move-to-bottom/fa|">');
    expect(partialCompound.labels).toEqual(['fade-in', 'fade-out', 'false']);
    const partialFade = partialCompound.items!.find((item) => item.label === 'fade-in')!;
    const partialSlash = partialCompound.analysis.text.indexOf('/');
    expect(partialFade.replace).toEqual({ start: partialSlash + 1, end: partialSlash + 3 });

    expect(complete('<a up-transition="move-to-bottom/fade-in/|">').items).toBeUndefined();
    expect(complete('<a up-transition="/|">').items).toBeUndefined();
    expect(complete('<a up-transition=move-l|').labels).toEqual(['move-left']);
  });

  it('suggests transition values for up-fail-transition and animation values', () => {
    expect(complete('<a up-fail-transition="cross-|">').labels).toEqual(['cross-fade']);

    const animations = complete('<a up-animation="|">');
    expect(animations.labels).toEqual([
      'fade-in',
      'fade-out',
      'move-to-top',
      'move-from-top',
      'move-to-bottom',
      'move-from-bottom',
      'move-to-left',
      'move-from-left',
      'move-to-right',
      'move-from-right',
      'none',
      'false',
    ]);
    expect(complete('<a up-close-animation="fade-|">').labels).toEqual(['fade-in', 'fade-out']);
    expect(complete('<a up-animation="move-to-|">').labels).toEqual([
      'move-to-top',
      'move-to-bottom',
      'move-to-left',
      'move-to-right',
    ]);
  });

  it('quotes multi-word values when the attribute value is unquoted', () => {
    const pending = complete('<a up-layer=|');
    expect(pending.labels).toContain('new modal');
    const modal = pending.items!.find((item) => item.label === 'new modal')!;
    expect(modal.insertText).toBe('"new modal"');
    const plain = pending.items!.find((item) => item.label === 'new')!;
    expect(plain.insertText).toBe('new');
  });

  it('suggests Unpoly pseudo-selectors in selector attributes', () => {
    const result = complete('<a up-target=":m|">');
    expect(result.labels).toEqual([':main', ':maybe']);
    const maybe = result.items!.find((item) => item.label === ':maybe')!;
    expect(maybe.kind).toBe('selector');
    expect(maybe.documentation).toContain('Marks a target selector as optional');
    const start = result.analysis.text.indexOf(':m');
    expect(maybe.replace).toEqual({ start, end: start + 2 });

    expect(complete('<a up-focus=":|">').labels).toEqual([':layer', ':main', ':maybe', ':none', ':origin']);
    expect(complete('<a up-target=".button, :ma|">').labels).toEqual([':main', ':maybe']);
  });

  it('suggests up to date IDs and classes from the current document', () => {
    const document = '<div id="content"><span class="card active"></span><a up-target="|">';
    const result = complete(document);
    expect(result.labels).toEqual(expect.arrayContaining(['#content', '.card', '.active', ':main', ':maybe']));

    const noSymbols = complete(document, { selectorSymbols: false });
    expect(noSymbols.labels).toContain(':main');
    expect(noSymbols.labels).not.toContain('#content');
    expect(noSymbols.labels).not.toContain('.card');

    const ids = complete('<div id="content"><span class="card active"></span><a up-target="#con|">');
    expect(ids.labels).toEqual(['#content']);

    const classes = complete('<div id="content"><span class="card active"></span><a up-target=".c|">');
    expect(classes.labels).toEqual(['.card']);

    expect(complete('<div id="content"><a up-target="con|">').items).toBeUndefined();
    expect(complete('<div id="content"><a up-target=".c|">', { selectorSymbols: false }).items).toBeUndefined();
  });

  it('does not complete values of unknown or free-form attributes', () => {
    expect(complete('<a data-up-method="|">').items).toBeUndefined();
    expect(complete('<a class="|">').items).toBeUndefined();
    expect(complete('<a up-confirm="|">').items).toBeUndefined();
    expect(complete('<a up-target="<%= |selector %>">').items).toBeUndefined();
  });

  it('supports pending values after = and after whitespace', () => {
    expect(complete('<a up-method=|').labels).toEqual(['get', 'post', 'put', 'patch', 'delete']);
    expect(complete('<a up-method= |').labels).toEqual(['get', 'post', 'put', 'patch', 'delete']);
  });
});

describe('completion in server-side templates', () => {
  const cases: Array<[string, string]> = [
    ['<a href="<%= path %>" up-t|>', 'up-target'],
    ['<a href="<%= path %>" up-t|></a>', 'up-target'],
    ['<#if user><div up-la|></#if>', 'up-layer'],
    ['{% if user %}<div up-la|>{% endif %}', 'up-layer'],
    ['{{#if user}}<div up-la|>{{/if}}', 'up-layer'],
    ['@if($user)<button up-acc|>@endif', 'up-accept'],
    ['<?php if ($user): ?><div up-po|><?php endif; ?>', 'up-poll'],
  ];

  for (const [fixture, expected] of cases) {
    it(`works in ${fixture}`, () => {
      expect(complete(fixture).labels).toContain(expected);
    });
  }

  it('works when the cursor is directly before a template closing tag', () => {
    expect(complete('<#if user><div up-|</#if>').labels).toContain('up-target');
    expect(complete('{% if user %}<div up-|{% endif %}').labels).toContain('up-target');
    expect(complete('@if($user)<button up-acc|@endif>').labels).toContain('up-accept');
  });

  it('does not suggest document symbols from commented or script content', () => {
    const result = complete(
      '<!-- <div id="commented" class="commented-class"></div> --><script>const s = "<span id=\'scripted\' class=\'scripted-class\'>";</script><div id="real" class="real-class"></div><a up-target="|">',
    );
    expect(result.labels).toContain('#real');
    expect(result.labels).toContain('.real-class');
    expect(result.labels).not.toContain('#commented');
    expect(result.labels).not.toContain('.commented-class');
    expect(result.labels).not.toContain('#scripted');
    expect(result.labels).not.toContain('.scripted-class');
  });

  it('works after masked expressions inside a start tag', () => {
    expect(complete('<div <%= attrs %> up-p|>').labels).toContain('up-poll');
    expect(complete('<div class="{{ classes }}" up-f|>').labels).toContain('up-follow');
  });
});
