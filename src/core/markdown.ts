import type { DirectiveDoc, SelectorDoc, ValueVariant } from './types';

export function escapeMarkdown(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/[`*_{}\[\]]/g, '\\$&')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\|/g, '\\|');
}

function codeFence(code: string, language: string): string {
  const runs = code.match(/`+/g) ?? [];
  const longest = runs.reduce((max, run) => Math.max(max, run.length), 0);
  const fence = '`'.repeat(Math.max(3, longest + 1));
  return `${fence}${language}\n${code}\n${fence}`;
}

export function directiveMarkdown(doc: DirectiveDoc, options: { compact?: boolean } = {}): string {
  const parts: string[] = [];
  if (doc.deprecated) {
    parts.push(`**Deprecated** — ${escapeMarkdown(doc.deprecated.message)}`);
  } else if (doc.experimental) {
    parts.push('*Experimental feature.*');
  }
  parts.push(`**\`${doc.name}\`**`);
  const text = options.compact ? doc.summary : doc.description || doc.summary;
  if (text) parts.push(escapeMarkdown(text));

  if (!options.compact) {
    const extras: string[] = [];
    if (doc.defaultValue !== undefined) extras.push(`Default: \`${doc.defaultValue}\``);
    if (doc.valueVariants?.length) {
      extras.push(`Values: ${doc.valueVariants.map((value) => `\`${value}\``).join(', ')}`);
    }
    if (extras.length > 0) parts.push(extras.join('  \n'));
    if (doc.example) parts.push(codeFence(doc.example, doc.exampleLanguage ?? 'html'));
  }
  if (doc.url) parts.push(`[Documentation](${doc.url})`);
  return parts.join('\n\n');
}

export function selectorMarkdown(selector: SelectorDoc): string {
  const parts = [`**\`${selector.name}\`**`];
  if (selector.description && selector.description !== selector.summary) {
    parts.push(escapeMarkdown(selector.description));
  } else if (selector.summary) {
    parts.push(escapeMarkdown(selector.summary));
  }
  if (selector.url) parts.push(`[Documentation](${selector.url})`);
  return parts.join('\n\n');
}

export function valueVariantMarkdown(attrName: string, variant: ValueVariant): string {
  const parts = [`**\`${attrName}=${variant.value}\`**`];
  const text = variant.description || variant.summary;
  if (text) parts.push(escapeMarkdown(text));
  if (variant.url) parts.push(`[Documentation](${variant.url})`);
  return parts.join('\n\n');
}

export function valueHintMarkdown(attrName: string, label: string, description?: string): string {
  const parts = [`**\`${attrName}=${label}\`**`];
  if (description) parts.push(escapeMarkdown(description));
  return parts.join('\n\n');
}
