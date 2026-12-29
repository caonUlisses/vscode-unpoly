# Unpoly IntelliSense

Completion, hover documentation and diagnostics for [Unpoly.js](https://unpoly.com) `up-*` attributes.

Unpoly is used through HTML attributes on links, forms, overlays, live fragments and more. This extension brings those attributes into your editor with documentation and typo protection, and it works in plain HTML as well as in server-side templates like ERB, FreeMarker, Blade, Django, Jinja, Twig, Liquid and Handlebars.

The extension runs entirely locally. The attribute catalog is bundled, so no network request is made while you edit.

## Features

### Attribute completion with documentation

Type `up-` inside an HTML start tag to see every documented Unpoly 3.x attribute that matches your prefix. Each suggestion includes its summary and a link to the official documentation.

- Boolean attributes insert as a bare flag, e.g. `up-follow`.
- Attributes that take a value insert a quoted placeholder, e.g. `up-target=""` with the cursor inside the quotes.
- If `=` already follows the cursor, only the attribute name is inserted.
- Attributes already present on the element are not suggested again, and common directives are ranked first.

Completion works in files that VS Code only treats as plain text, such as `.ftl` or `.erb` files without a dedicated language extension.

### Hover documentation

Hover any `up-*` attribute to see its description, default value, supported values and an example from the official Unpoly docs. Hovering a value such as `get` in `up-method="get"`, `new` in `up-layer="new"`, or `:maybe` in `up-target=":maybe"` shows documentation for that value or selector as well.

### Diagnostics and quick fixes

Unknown attributes in an HTML start tag are reported with a suggestion when a documented directive is close:

```html
<div up-targe=".content"></div>
<!-- Unknown Unpoly directive 'up-targe'. Did you mean 'up-target'? -->
```

Use the quick fix (lightbulb) to replace typos in one step. Deprecated attributes such as `up-close`, `up-modal`, `up-drawer`, `up-popup`, `up-observe` and `up-fieldset` are reported with their recommended replacement:

```html
<button up-close>Close</button>
<!-- up-close is deprecated. Use [up-dismiss] instead. -->
```

- Only attributes in a clear attribute-name position inside a start tag are checked. Text, comments, `<script>`, `<style>`, closing tags and template expressions are never flagged.
- The `up-on-*` callback family is accepted as a documented pattern.
- The conditional deprecation of `up-href` is understood: it is only reported when `up-follow` is missing on the same element.
- Both unknown-directive and deprecated-attribute diagnostics can be turned off or have their severity changed in settings.

### Value completion

Inside attributes with a known set of values, the extension suggests them with short explanations:

- `up-method` and `up-validate-method`: `get`, `post`, `put`, `patch`, `delete`
- `up-layer`: stacking modes (`new`, `swap`, `shatter`), shorthand modes (`new modal`, `new drawer`, `new popup`, `new cover`) and overlay modes after `new `
- `up-mode`, `up-position`, `up-align`, `up-size`
- `up-transition` and `up-fail-transition`: `cross-fade`, `move-up`, `move-down`, `move-left`, `move-right`, `none`, `false`. After typing `/`, animations are suggested to build compound transitions such as `move-to-bottom/fade-in`
- `up-animation` and `up-close-animation`: `fade-in`, `fade-out`, `move-to-top`, `move-from-top`, `move-to-bottom`, `move-from-bottom`, `move-to-left`, `move-from-left`, `move-to-right`, `move-from-right`, `none`, `false`
- `up-history`, `up-focus`, `up-fail-focus`, `up-scroll`, `up-fail-scroll`, `up-scroll-behavior`
- `up-preload`, `up-peel`, `up-revalidate`, `up-fixed`, `up-anchored`, `up-boot`, `up-match`, `up-if-layer`, `up-watch-event`, `up-fail`

### Selector completion

In selector attributes like `up-target`, `up-fail-target`, `up-switch`, `up-validate`, `up-focus` and `up-scroll`:

- Unpoly pseudo-selectors `:layer`, `:main`, `:maybe`, `:none` and `:origin` are suggested and documented.
- IDs (`#content`) and classes (`.card`) used in the current document are suggested while typing `#` or `.`, so selecting an existing fragment is quick. This can be disabled with `unpoly.completion.selectorSymbols`.

### Template support

The extension uses a template-aware masking pass before scanning HTML. Template expressions are treated as opaque and kept at their original offsets, while surrounding HTML attributes are analyzed normally. It does not need a separate language server for each template engine.

| Template family | Typical files | Handled syntax |
| --- | --- | --- |
| HTML | `.html`, `.htm` | HTML start tags and comments |
| ERB / Rails | `.html.erb`, `.erb`, `.rhtml` | `<% %>`, `<%= %>`, `<%# %>`, plus embedded HTML |
| FreeMarker | `.ftl`, `.ftlh`, `.ftlx` | `<#...>`, `</#...>`, `<@...>`, `[#...]`, `[@...]`, `[=...]`, `${...}` |
| Django / Jinja / Nunjucks | `.html`, `.jinja`, `.jinja2`, `.j2`, `.njk` | `{{ }}`, `{% %}`, `{# #}`, `{% comment %}...{% endcomment %}` |
| Laravel Blade | `.blade.php` | `{{ }}`, `{!! !!}`, `{{-- --}}`, `@directive(...)`, `@php...@endphp` |
| Twig | `.twig` | `{{ }}`, `{% %}`, `{# #}` |
| Liquid | `.liquid` | `{{ }}`, `{% %}` |
| Handlebars / Mustache | `.hbs`, `.handlebars`, `.mustache` | `{{ }}`, `{{{ }}}`, `{{!-- --}}` and block helpers |
| PHP | `.php` | `<?php ... ?>`, `<?= ... ?>` |
| EEx / HEEx | `.eex`, `.heex` | `<% %>`-style expressions |

HTML inside template blocks such as `@if(...) ... @endif` or `{% if %} ... {% endif %}` is scanned. Template expressions themselves are not, so an attribute written inside `<%= ... %>` or `{{ ... }}` is not suggested or diagnosed. Attributes generated by server-side helpers (for example Rails `link_to ..., up: ...` or Blade component props) are also outside the scope of this version.

## Settings

| Setting | Default | Description |
| --- | --- | --- |
| `unpoly.enabled` | `true` | Enable or disable all features. |
| `unpoly.files.include` | `[]` | Extra glob patterns for files that should be treated as templates, e.g. `**/*.tpl`. |
| `unpoly.files.exclude` | `["**/node_modules/**", "**/vendor/**", "**/.git/**"]` | Glob patterns that are never analyzed. |
| `unpoly.completion.snippets` | `true` | Insert a quoted value placeholder for attributes that take a value. |
| `unpoly.completion.selectorSymbols` | `true` | Suggest IDs and classes from the current document in selector attributes. |
| `unpoly.diagnostics.unknownDirectives` | `"warning"` | Severity of unknown-directive diagnostics: `off`, `information`, `warning` or `error`. |
| `unpoly.diagnostics.deprecated` | `"warning"` | Severity of deprecated-attribute diagnostics: `off`, `information`, `warning` or `error`. |

Files are matched by extension and language ID. If you use another template extension, add it with `unpoly.files.include`, or enable the right language ID; common HTML-like language IDs are already recognized.

## How it works

1. Template delimiters, blocks and raw-text elements are masked to spaces while preserving offsets and newlines.
2. The HTML scanner from `vscode-html-languageservice` tokenizes the masked document.
3. Completion, hover, diagnostics and quick fixes are computed by a VS Code-independent TypeScript core in `src/core`.
4. The attribute catalog is generated from the official Unpoly API documentation (`unpoly.com`) and committed in `src/core/catalog.json`. The current catalog was generated from Unpoly 3.15.0.

No language server is required. The features use VS Code's built-in completion, hover, diagnostics and code action APIs, which also lets the extension work in files that VS Code opens as plain text.

## Development

Requires Node.js 20 or newer.

```bash
npm install
npm run build          # bundle the extension into dist/extension.js
npm test               # run unit tests with Vitest
npm run typecheck      # TypeScript check
npm run test:integration  # run tests in a VS Code Extension Host (needs a display or xvfb)
npm run package        # build a .vsix with vsce
```

Press `F5` in VS Code (with this folder open) to launch an Extension Development Host with the extension loaded. The launch configuration builds the extension first.

To refresh the attribute catalog after a new Unpoly release:

```bash
npm run catalog:update
npm run catalog:update -- --check  # fail if the committed catalog is stale
```

The generator parses the published Markdown docs from `unpoly.com`, including attribute pages, modifying attributes, value-specific pages, deprecated notices and target selectors. It does not modify anything outside `src/core/catalog.json`.

### Project layout

```
src/core/          framework-independent analysis and features
  analysis.ts      HTML tokenization and cursor contexts
  templateMask.ts  template-aware masking
  catalog.json     generated Unpoly attribute catalog
  completion.ts    directive and value completion
  hover.ts         Markdown hover content
  diagnostics.ts   unknown/deprecated diagnostics and fixes
  values.ts        curated enum and selector value hints
  files.ts         supported extension/language filtering
src/vscode/        thin VS Code adapter (providers, settings, diagnostics controller)
src/extension.ts   activation
scripts/           catalog generator
test/              unit tests (Vitest) and Extension Host tests
```

## Known limitations

- Targets Unpoly 3.x. Removed 2.x attributes are not part of the catalog, except where current docs still document a deprecated alias.
- Only literal HTML attributes are analyzed. Values inside template expressions and attributes generated by backend helpers are not.
- Attributes whose value is free-form JavaScript (`up-on-*` callbacks) or structured JSON (`up-data`, `up-params`) do not get completion.
- Value completion covers documented enumerations and common Unpoly selector syntax; arbitrary CSS selectors, custom overlay modes and custom transitions or animations registered with `up.transition()`/`up.animation()` remain free text.

## License

MIT. See the `LICENSE` file in the repository.
