import { describe, expect, it } from 'vitest';
import { getHover } from '../src/core/hover';
import { analyzeFixture } from './helpers';

function hoverAt(input: string) {
  const { analysis, offset } = analyzeFixture(input);
  return getHover(analysis, offset);
}

describe('hover', () => {
  it('shows documentation for a directive name', () => {
    const hover = hoverAt('<div up-po|ll>');
    expect(hover).toBeDefined();
    expect(hover!.range).toEqual({ start: 5, end: 12 });
    expect(hover!.markdown).toContain('`up-poll`');
    expect(hover!.markdown).toContain('reloaded from the server periodically');
    expect(hover!.markdown).toContain('[Documentation](https://unpoly.com/api/up-poll)');
  });

  it('shows documentation and defaults for modifying attributes', () => {
    const hover = hoverAt('<a href="/" up-follow up-tar|get=".x">');
    expect(hover).toBeDefined();
    expect(hover!.markdown).toContain('`up-target`');
    expect(hover!.markdown).toContain('target selector to update');
    expect(hover!.markdown).toContain('Default: `:main`');
    expect(hover!.markdown).toContain('https://unpoly.com/api/up-follow#up-target');
  });

  it('marks deprecated and experimental directives', () => {
    const deprecated = hoverAt('<a up-cl|ose>Close</a>');
    expect(deprecated).toBeDefined();
    expect(deprecated!.markdown).toContain('Deprecated');
    expect(deprecated!.markdown).toContain('up-dismiss');

    const drawer = hoverAt('<a up-dra|wer="/menu">Menu</a>');
    expect(drawer!.markdown).toContain('Deprecated');
    expect(drawer!.markdown).toContain('up-layer');
  });

  it('shows a generic hover for unknown up-on-* callbacks', () => {
    const hover = hoverAt('<div up-on-my-event|="handler()">');
    expect(hover).toBeDefined();
    expect(hover!.markdown).toContain('up-on-');
    expect(hover!.markdown).toContain('up-on-loaded');
  });

  it('shows documentation for enum values, layer values and value variants', () => {
    const method = hoverAt('<a up-method="g|et">');
    expect(method).toBeDefined();
    expect(method!.markdown).toContain('`up-method=get`');
    expect(method!.markdown).toContain('GET');
    expect(method!.range).toEqual({ start: 14, end: 17 });

    const variant = hoverAt('<a up-layer="n|ew modal">');
    expect(variant).toBeDefined();
    expect(variant!.markdown).toContain('up-layer=new');
    expect(variant!.markdown).toContain('Shows the response to a link click');

    const mode = hoverAt('<a up-layer="new dr|awer">');
    expect(mode).toBeDefined();
    expect(mode!.markdown).toContain('up-layer=drawer');
    expect(mode!.markdown).toContain('sliding in from the side');

    const fixed = hoverAt('<div up-fixed="t|op">');
    expect(fixed).toBeDefined();
    expect(fixed!.markdown).toContain('top edge of the screen');
  });

  it('shows documentation for transition and animation values', () => {
    const transition = hoverAt('<a up-transition="move-l|eft">');
    expect(transition).toBeDefined();
    expect(transition!.markdown).toContain('`up-transition=move-left`');
    expect(transition!.markdown).toContain('Moves the old element left');

    const compound = hoverAt('<a up-transition="move-to-bottom/fa|de-in">');
    expect(compound).toBeDefined();
    expect(compound!.markdown).toContain('`up-transition=move-to-bottom/fade-in`');
    expect(compound!.markdown).toContain('Fades the element in');
    const start = '<a up-transition="move-to-bottom/'.length;
    expect(compound!.range).toEqual({ start, end: start + 'fade-in'.length });

    const animation = hoverAt('<a up-animation="fade-o|ut">');
    expect(animation).toBeDefined();
    expect(animation!.markdown).toContain('`up-animation=fade-out`');
    expect(animation!.markdown).toContain('Fades the element out');
  });

  it('shows documentation for Unpoly pseudo-selectors inside selector attributes', () => {
    const hover = hoverAt('<a up-target=":ma|ybe">');
    expect(hover).toBeDefined();
    expect(hover!.markdown).toContain('`:maybe`');
    expect(hover!.markdown).toContain('Marks a target selector as optional');
    expect(hover!.range.start).toBe('<a up-target="'.length);
    expect(hover!.range.end).toBe('<a up-target=":maybe'.length);
  });

  it('returns nothing for unknown, masked, free-form or empty positions', () => {
    expect(hoverAt('<div up-unknown|>')).toBeUndefined();
    expect(hoverAt('<div up-|')).toBeUndefined();
    expect(hoverAt('<div |class="x">')).toBeUndefined();
    expect(hoverAt('<!-- <div up-po|ll> -->')).toBeUndefined();
    expect(hoverAt('<script>const x = "<div up-po|ll>";</script>')).toBeUndefined();
    expect(hoverAt('<a up-target="<%= |value %>">')).toBeUndefined();
    expect(hoverAt('<a up-confirm="Rea|lly?">')).toBeUndefined();
    expect(hoverAt('<a up-target=".con|tent">')).toBeUndefined();
  });
});
