# Changelog

## 0.1.1

- Value completion for `up-transition`, `up-fail-transition`, `up-animation` and `up-close-animation`.
- Compound transitions: after typing `/` inside `up-transition`, animations are suggested to complete values like `move-to-bottom/fade-in`.
- Hover documentation for transition and animation values.

## 0.1.0

Initial release.

- Completion for Unpoly 3.x `up-*` attributes with summaries, documentation links and value placeholders.
- Hover documentation for directives, enum values, layer values, value variants and Unpoly pseudo-selectors.
- Diagnostics for unknown and deprecated directives, with quick fixes.
- Value completion for documented enumerations, `up-layer` modes and Unpoly selector pseudo-classes.
- ID and class suggestions from the current document in selector attributes.
- Template-aware support for HTML, ERB, FreeMarker, Django/Jinja/Nunjucks, Blade, Twig, Liquid, Handlebars/Mustache, PHP and EEx/HEEx.
- Settings to enable/disable features, add extra file globs, and configure diagnostics.
