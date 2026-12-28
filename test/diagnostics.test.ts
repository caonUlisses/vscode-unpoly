import { describe, expect, it } from 'vitest';
import { analyze } from '../src/core/analysis';
import { catalog } from '../src/core/catalog';
import { getDiagnostics } from '../src/core/diagnostics';
import type { DiagnosticOptions } from '../src/core/types';

const DEFAULTS: DiagnosticOptions = { unknownDirectives: 'warning', deprecated: 'warning' };

function diagnosticsFor(text: string, options: Partial<DiagnosticOptions> = {}) {
  return getDiagnostics(analyze(text), { ...DEFAULTS, ...options });
}

describe('diagnostics', () => {
  it('flags unknown up-* attributes and suggests the closest active directive', () => {
    const diagnostics = diagnosticsFor('<div up-targe=".x"></div>');
    expect(diagnostics).toHaveLength(1);
    const diagnostic = diagnostics[0];
    expect(diagnostic.code).toBe('unknown-directive');
    expect(diagnostic.severity).toBe('warning');
    expect(diagnostic.message).toBe("Unknown Unpoly directive 'up-targe'. Did you mean 'up-target'?");
    expect(diagnostic.range).toEqual({ start: 5, end: 13 });
    expect(diagnostic.fix).toEqual({ title: "Replace with 'up-target'", range: { start: 5, end: 13 }, newText: 'up-target' });
  });

  it('flags unknown attributes without a suggestion when nothing is close enough', () => {
    const diagnostics = diagnosticsFor('<div up-zzzz></div>');
    expect(diagnostics).toHaveLength(1);
    expect(diagnostics[0].message).toBe("Unknown Unpoly directive 'up-zzzz'.");
    expect(diagnostics[0].fix).toBeUndefined();
  });

  it('does not flag documented directives, case variants or the up-on-* family', () => {
    const valid = [
      '<div up-poll up-target=".x" up-method="get" up-on-loaded="done()"></div>',
      '<div UP-POLL></div>',
      '<div up-on-custom-event="handler()"></div>',
      '<div up-on-="handler()"></div>',
      '<div up-on-=""></div>',
      '<div class="up-targe" data-up-targe="x"></div>',
    ];
    for (const text of valid) {
      expect(diagnosticsFor(text), text).toEqual([]);
    }
  });

  it('ignores unknown up-* names in text, comments, scripts, styles, templates and closing tags', () => {
    const fixtures = [
      'text up-targe <p>ok</p>',
      '<!-- <div up-targe> -->',
      '<script>const html = "<div up-targe>";</script>',
      '<style>.x { content: "<div up-targe>"; }</style>',
      '<textarea><div up-targe></textarea>',
      '<title><div up-targe></title>',
      '<div <%= "up-targe" %>></div>',
      '<div {{ up-targe }}></div>',
      '<div>{% if x %}up-targe{% endif %}</div>',
      '<div {{!-- <span up-targe> --}}></div>',
      '{% comment %}<div up-targe>{% endcomment %}',
      '@php $x = "<div up-targe>"; @endphp',
      '<?php echo "<div up-targe>"; ?>',
      '</div up-targe>',
    ];
    for (const text of fixtures) {
      expect(diagnosticsFor(text), text).toEqual([]);
    }
  });

  it('still flags unknown directives when a template expression shares the tag', () => {
    const diagnostics = diagnosticsFor('<div <%= attrs %> up-targe></div>');
    expect(diagnostics).toHaveLength(1);
    expect(diagnostics[0].code).toBe('unknown-directive');
  });

  it('flags deprecated directives with a replacement quick fix', () => {
    const close = diagnosticsFor('<button up-close>Close</button>');
    expect(close).toHaveLength(1);
    expect(close[0].code).toBe('deprecated-directive');
    expect(close[0].message).toContain('up-close is deprecated.');
    expect(close[0].message).toContain('up-dismiss');
    expect(close[0].fix).toEqual({ title: "Replace with 'up-dismiss'", range: { start: 8, end: 16 }, newText: 'up-dismiss' });

    const drawer = diagnosticsFor('<a href="/" up-drawer>Menu</a>');
    expect(drawer).toHaveLength(1);
    expect(drawer[0].fix).toMatchObject({ newText: 'up-layer="new drawer"' });
    expect(drawer[0].fix!.range.start).toBe('<a href="/" '.length);
    expect(drawer[0].fix!.range.end).toBe('<a href="/" up-drawer'.length);

    const observe = diagnosticsFor('<input up-observe="onChange()">');
    expect(observe).toHaveLength(1);
    expect(observe[0].fix).toMatchObject({ range: { start: 7, end: 17 }, newText: 'up-watch' });
  });

  it('handles conditional deprecations like up-href', () => {
    const alone = diagnosticsFor('<span up-href="/details">Read more</span>');
    expect(alone).toHaveLength(1);
    expect(alone[0].code).toBe('deprecated-directive');
    expect(alone[0].fix).toBeUndefined();

    const paired = diagnosticsFor('<span up-follow up-href="/details">Read more</span>');
    expect(paired).toEqual([]);
  });

  it('respects severity and off settings', () => {
    expect(diagnosticsFor('<div up-targe></div>', { unknownDirectives: 'off' })).toEqual([]);
    expect(diagnosticsFor('<div up-targe></div>', { unknownDirectives: 'error' })[0].severity).toBe('error');
    expect(diagnosticsFor('<div up-targe></div>', { unknownDirectives: 'information' })[0].severity).toBe('information');
    expect(diagnosticsFor('<button up-close></button>', { deprecated: 'off' })).toEqual([]);
    expect(diagnosticsFor('<button up-close></button>', { deprecated: 'information' })[0].severity).toBe('information');
  });

  it('diagnoses every unknown attribute in a large template fixture', () => {
    const diagnostics = diagnosticsFor(
      '<form up-validate up-qqq><input name="q" up-autosubmit up-mm><button up-targe>Go</button></form>',
    );
    expect(diagnostics.map((diagnostic) => diagnostic.message)).toEqual([
      "Unknown Unpoly directive 'up-qqq'.",
      "Unknown Unpoly directive 'up-mm'.",
      "Unknown Unpoly directive 'up-targe'. Did you mean 'up-target'?",
    ]);
  });
});

describe('catalog', () => {
  it('contains the Unpoly 3.x API surface', () => {
    expect(catalog.unpolyVersion.startsWith('3.')).toBe(true);
    const names = Object.keys(catalog.directives);
    expect(names.length).toBeGreaterThan(140);
    for (const name of names) {
      const doc = catalog.directives[name];
      expect(name).toMatch(/^up-[a-z0-9-]+$/);
      expect(doc.name).toBe(name);
      expect(doc.summary.length).toBeGreaterThan(0);
      expect(doc.url).toMatch(/^https:\/\/unpoly\.com\//);
    }
  });

  it('captures flag/value semantics, defaults, variants and deprecations', () => {
    expect(catalog.directives['up-follow'].flag).toBe(true);
    expect(catalog.directives['up-poll'].flag).toBe(true);
    expect(catalog.directives['up-target'].flag).toBe(false);
    expect(catalog.directives['up-target'].defaultValue).toBe(':main');
    expect(catalog.directives['up-target'].summary).toContain('target selector to update');
    expect(catalog.directives['up-layer'].flag).toBe(false);
    expect(catalog.directives['up-layer'].valueVariants).toContain('new');
    expect(catalog.directives['up-fixed'].valueVariants).toEqual(expect.arrayContaining(['top', 'bottom']));

    expect(catalog.directives['up-close'].deprecated).toMatchObject({ replacement: 'up-dismiss' });
    expect(catalog.directives['up-drawer'].deprecated).toMatchObject({ replacement: 'up-layer="new drawer"' });
    expect(catalog.directives['up-href'].deprecated).toMatchObject({ requires: 'up-follow' });
    expect(catalog.directives['up-on-loaded']).toBeDefined();
    expect(catalog.directives['up-on-fail-finished']).toBeDefined();
    expect(catalog.directives['up-fieldset'].deprecated).toBeDefined();
    expect(catalog.directives['up-observe'].deprecated).toBeDefined();
  });

  it('contains documented target selector pseudo-classes and value variants', () => {
    for (const selector of [':layer', ':main', ':maybe', ':none', ':origin']) {
      expect(catalog.selectors[selector]).toBeDefined();
      expect(catalog.selectors[selector].summary.length).toBeGreaterThan(0);
    }
    expect(catalog.valueVariants['up-boot']?.map((variant) => variant.value)).toEqual(['manual']);
  });
});
