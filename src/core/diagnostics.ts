import type { Analysis } from './analysis';
import { catalog, getDirective, isUpAttributeName } from './catalog';
import type { CoreDiagnostic, DiagnosticOptions, DiagnosticSeverity, DirectiveDoc } from './types';

function editDistance(a: string, b: string): number {
  const rows = a.length + 1;
  const cols = b.length + 1;
  const previous = new Array<number>(cols);
  const current = new Array<number>(cols);
  for (let j = 0; j < cols; j++) previous[j] = j;
  for (let i = 1; i < rows; i++) {
    current[0] = i;
    for (let j = 1; j < cols; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      current[j] = Math.min(current[j - 1] + 1, previous[j] + 1, previous[j - 1] + cost);
    }
    for (let j = 0; j < cols; j++) previous[j] = current[j];
  }
  return previous[cols - 1];
}

function nearestActiveDirective(name: string): string | undefined {
  const threshold = Math.max(1, Math.min(3, Math.floor(name.length / 3)));
  let best: { name: string; distance: number } | undefined;
  for (const doc of Object.values(catalog.directives)) {
    if (doc.deprecated) continue;
    const distance = editDistance(name, doc.name);
    if (distance > threshold) continue;
    if (!best || distance < best.distance || (distance === best.distance && doc.name < best.name)) {
      best = { name: doc.name, distance };
    }
  }
  return best?.name;
}

function severityFor(setting: DiagnosticOptions['unknownDirectives']): DiagnosticSeverity | undefined {
  if (setting === 'off') return undefined;
  return setting;
}

function deprecatedDiagnostic(attr: { name: string; lowerName: string; nameRange: { start: number; end: number }; fullRange: { start: number; end: number } }, doc: DirectiveDoc, severity: DiagnosticSeverity): CoreDiagnostic | undefined {
  const deprecated = doc.deprecated;
  if (!deprecated) return undefined;
  const message = `${attr.name} is deprecated. ${deprecated.message}`;
  let fix: CoreDiagnostic['fix'];
  if (deprecated.replacement) {
    const fullReplacement = deprecated.replacement.includes('=');
    fix = {
      title: `Replace with '${deprecated.replacement}'`,
      range: fullReplacement ? attr.fullRange : attr.nameRange,
      newText: deprecated.replacement,
    };
  }
  return {
    message,
    range: attr.nameRange,
    severity,
    code: 'deprecated-directive',
    ...(fix ? { fix } : {}),
  };
}

export function getDiagnostics(analysis: Analysis, options: DiagnosticOptions): CoreDiagnostic[] {
  const diagnostics: CoreDiagnostic[] = [];
  const unknownSeverity = severityFor(options.unknownDirectives);
  const deprecatedSeverity = severityFor(options.deprecated);

  for (const tag of analysis.tags) {
    for (const attr of tag.attributes) {
      if (!isUpAttributeName(attr.lowerName)) continue;
      const doc = getDirective(attr.lowerName);

      if (doc) {
        if (doc.deprecated && deprecatedSeverity) {
          if (doc.deprecated.requires && tag.attributes.some((other) => other.lowerName === doc.deprecated?.requires)) {
            continue;
          }
          const diagnostic = deprecatedDiagnostic(attr, doc, deprecatedSeverity);
          if (diagnostic) diagnostics.push(diagnostic);
        }
        continue;
      }

      // up-on-* is a documented attribute family; unknown event suffixes are not flagged.
      if (/^up-on-/.test(attr.lowerName)) continue;

      if (!unknownSeverity) continue;
      const suggestion = nearestActiveDirective(attr.lowerName);
      const message = suggestion
        ? `Unknown Unpoly directive '${attr.name}'. Did you mean '${suggestion}'?`
        : `Unknown Unpoly directive '${attr.name}'.`;
      diagnostics.push({
        message,
        range: attr.nameRange,
        severity: unknownSeverity,
        code: 'unknown-directive',
        ...(suggestion
          ? {
              fix: {
                title: `Replace with '${suggestion}'`,
                range: attr.nameRange,
                newText: suggestion,
              },
            }
          : {}),
      });
    }
  }
  return diagnostics;
}
