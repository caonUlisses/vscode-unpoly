#!/usr/bin/env node
// Regenerates src/core/catalog.json from the official Unpoly documentation.
//
// Usage:
//   node scripts/generate-catalog.mjs            # write catalog
//   node scripts/generate-catalog.mjs --check    # fail if catalog is outdated
//
// The catalog is committed so the extension works offline and never touches
// the network at runtime. Run this script after a new Unpoly release.

import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUTPUT = resolve(ROOT, 'src/core/catalog.json');
const BASE = 'https://unpoly.com';

// Attributes that are commonly written as bare flags. They are inserted
// without a value placeholder by the completion provider.
const FLAG_OVERRIDES = new Set([
  'up-accept',
  'up-asset',
  'up-back',
  'up-clickable',
  'up-close',
  'up-dash',
  'up-defer',
  'up-dismiss',
  'up-drawer',
  'up-expand',
  'up-fieldset',
  'up-flashes',
  'up-follow',
  'up-form-group',
  'up-hungry',
  'up-instant',
  'up-keep',
  'up-main',
  'up-meta',
  'up-modal',
  'up-nav',
  'up-observe',
  'up-poll',
  'up-popup',
  'up-preload',
  'up-submit',
  'up-validate',
  'up-viewport',
]);

async function fetchText(url, attempt = 1) {
  let lastError;
  for (let i = 0; i < 3; i++) {
    try {
      const response = await fetch(url, { headers: { 'user-agent': 'unpoly-intellisense-catalog-generator' } });
      if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
      return await response.text();
    } catch (error) {
      lastError = error;
      await new Promise((r) => setTimeout(r, 250 * (attempt + 1)));
    }
  }
  throw lastError;
}

function decodeEntities(text) {
  return text
    .replace(/&quot;/g, '"')
    .replace(/&#34;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&');
}

function stripMarkdown(input) {
  let text = input;
  let previous;
  // Unwrap links, including link labels that contain a nested [attr] label.
  do {
    previous = text;
    text = text.replace(/\[((?:[^\[\]]|\[[^\[\]]*\])*)\]\((?:[^()]|\([^()]*\))*\)/g, '$1');
  } while (text !== previous);
  text = text
    .replace(/`([^`]*)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/<[^>]+>/g, '');
  text = decodeEntities(text)
    .replace(/(^|\n)\s*(?:>\s*)+/g, '$1')
    .replace(/(^|[\s(])_([^_\n]+)_(?=$|[\s).,;:!?])/g, '$1$2');
  return text.replace(/\s+/g, ' ').trim();
}

function stripNavs(markdown) {
  return markdown.replace(/<nav\b[^>]*>[\s\S]*?<\/nav>/gi, '');
}

function stripFencedBlocks(markdown) {
  return markdown.replace(/```[\s\S]*?```/g, '');
}

// When the same modifying attribute is documented on several pages, prefer
// the page where it is most canonical (e.g. up-target on up-follow).
const PAGE_PRIORITY = {
  'up-follow': 100,
  'up-submit': 95,
  'up-layer-new': 90,
  'up-watch': 90,
  'up-defer': 80,
  'up-poll': 80,
  'up-hungry': 80,
  'up-accept': 75,
  'up-dismiss': 75,
  'up-autosubmit': 75,
  'up-validate': 75,
  'up-keep': 70,
  'up-preload': 70,
  'up-instant': 70,
  'up-clickable': 70,
  'up-form-group': 70,
  'up-flashes': 70,
  'up-expand': 70,
  'up-switch': 70,
};

function priorityForPage(page, modifierName) {
  let priority = PAGE_PRIORITY[page.baseName] ?? 50;
  if (page.baseName === modifierName) priority += 100;
  return priority;
}

function parseFrontMatter(text) {
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!match) return { meta: {}, body: text };
  const meta = {};
  for (const line of match[1].split(/\r?\n/)) {
    const kv = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (!kv) continue;
    let value = kv[2].trim();
    try {
      value = JSON.parse(value);
    } catch {
      value = value.replace(/^"|"$/g, '');
    }
    meta[kv[1]] = value;
  }
  return { meta, body: text.slice(match[0].length) };
}

function firstCodeBlock(markdown) {
  const match = markdown.match(/```([A-Za-z0-9+#-]*)\r?\n([\s\S]*?)```/);
  if (!match) return undefined;
  const code = match[2].replace(/\s+$/, '');
  return { language: match[1] || 'html', code };
}

function firstExample(markdown) {
  for (const match of markdown.matchAll(/```([A-Za-z0-9+#-]*)\r?\n([\s\S]*?)```/g)) {
    const language = match[1].toLowerCase();
    const htmlish = ['', 'html', 'htm', 'erb', 'html+erb', 'twig', 'liquid', 'blade', 'php', 'jinja', 'jinja2', 'django', 'handlebars', 'hbs', 'ftl', 'freemarker', 'xml', 'svg'];
    if (htmlish.includes(language)) {
      return { language: language || 'html', code: match[2].replace(/\s+$/, '') };
    }
  }
  return undefined;
}

function parseNotice(body) {
  let deprecated;
  let experimental = false;
  const deprecation = body.match(/\*\*This feature has been deprecated\*\*\.?\s*([\s\S]*?)(?:\r?\n\r?\n|$)/);
  if (deprecation) {
    const message = stripMarkdown(deprecation[1]);
    let replacement;
    const useMatch = message.match(/\bUse\s+\[?(up-[a-z0-9][a-z0-9-]*(?:="[^"]*")?)\]?/i);
    if (useMatch && /^up-[a-z0-9-]+(?:="[^"]*")?$/.test(useMatch[1])) {
      replacement = useMatch[1];
    }
    // Some deprecations are conditional, e.g. "Also set an [up-follow] attribute".
    const requires = message.match(/Also set an \[(up-[a-z0-9-]+)\]/)?.[1];
    deprecated = { message, ...(replacement ? { replacement } : {}), ...(requires ? { requires } : {}) };
  }
  if (/\*\*This feature is experimental\*\*/.test(body)) experimental = true;
  return { deprecated, experimental };
}

function dropNoticeParagraphs(markdown) {
  return markdown
    .split(/\r?\n\r?\n/)
    .filter((paragraph) => {
      const trimmed = paragraph.trim();
      if (!trimmed) return false;
      if (trimmed.startsWith('**This feature has been deprecated**')) return false;
      if (trimmed.startsWith('**This feature is experimental**')) return false;
      if (trimmed.startsWith('Load [') && trimmed.includes('unpoly-migrate.js')) return false;
      return true;
    })
    .join('\n\n');
}

function cap(text, max) {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const lastStop = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('.\n'));
  return (lastStop > max * 0.5 ? cut.slice(0, lastStop + 1) : cut).trim();
}

function parseAttributePage(text, url) {
  const { meta, body: rawBody } = parseFrontMatter(text);
  const nameMatch = String(meta.name ?? '').match(/^\[([a-zA-Z0-9_-]+)(?:=(.*))?\]$/);
  if (!nameMatch) return undefined;
  const baseName = nameMatch[1];
  const variantValue = nameMatch[2] ? nameMatch[2].replace(/^['"]|['"]$/g, '') : undefined;
  const body = stripNavs(rawBody).replace(/\r\n/g, '\n');
  const notice = parseNotice(body);

  // Prose before the first section heading or horizontal rule.
  const afterH1 = body.replace(/^#\s+.*$/m, '');
  const proseEnd = afterH1.search(/^(##\s|---\s*$)/m);
  const proseRaw = stripFencedBlocks(dropNoticeParagraphs(proseEnd >= 0 ? afterH1.slice(0, proseEnd) : afterH1));
  const paragraphs = proseRaw
    .split(/\n\s*\n/)
    .map((p) => stripMarkdown(p.trim()))
    .filter(Boolean);
  const summary = cap(paragraphs[0] ?? '', 280);
  const description = cap(paragraphs.join(' '), 1400);
  const example = firstExample(afterH1);

  return {
    meta,
    url: meta.url || url.replace(/\.md$/, ''),
    baseName,
    variantValue,
    summary,
    description,
    example,
    deprecated: notice.deprecated,
    experimental: notice.experimental,
    body,
  };
}

function parseModifierAttributes(page) {
  const lines = page.body.split('\n');
  const result = [];
  for (let i = 0; i < lines.length; i++) {
    const heading = lines[i].match(/^(#{2,6})\s+\[([^\]]+)\](?:\s*\((Experimental|Deprecated)\))?/);
    if (!heading) continue;
    const level = heading[1].length;
    const inside = heading[2];
    const eq = inside.indexOf('=');
    const name = eq >= 0 ? inside.slice(0, eq) : inside;
    if (!name.startsWith('up-')) continue;
    const defaultValue = eq >= 0 ? inside.slice(eq + 1).replace(/^['"]|['"]$/g, '') : undefined;
    const chunkLines = [];
    let j = i + 1;
    for (; j < lines.length; j++) {
      const next = lines[j].match(/^(#{1,6})\s+/);
      if (next && next[1].length <= level) break;
      chunkLines.push(lines[j]);
    }
    let chunk = chunkLines.join('\n').trim();
    chunk = chunk.replace(/^\s*\(optional\)\s*\n?/i, '');
    const isExperimental = heading[3] === 'Experimental' || /\(Experimental\)/.test(chunk);
    const isDeprecated = heading[3] === 'Deprecated';
    const text = stripFencedBlocks(chunk)
      .split(/\n\s*\n/)
      .map((p) => stripMarkdown(p.trim()))
      .filter((p) => p && !/^\(optional\)$/i.test(p) && !/^Type:\s/.test(p))
      .join(' ');
    const example = firstExample(chunk);
    result.push({
      name,
      defaultValue,
      summary: cap(text, 320),
      description: cap(text, 1400),
      example,
      experimental: isExperimental,
      deprecated: isDeprecated,
      url: `${page.url}#${name}`,
    });
  }
  return result;
}

function nearMention(body, name) {
  for (const paragraph of body.split(/\n\s*\n/)) {
    if (paragraph.includes(`[${name}`)) {
      const text = stripMarkdown(paragraph.trim());
      if (text) return cap(text, 320);
    }
  }
  return undefined;
}

function collectCodeFlagUsage(pages) {
  const usage = new Map();
  for (const page of pages) {
    for (const match of page.body.matchAll(/```([A-Za-z0-9+#-]*)\r?\n([\s\S]*?)```/g)) {
      const lang = match[1].toLowerCase();
      const htmlish = ['', 'html', 'htm', 'erb', 'html+erb', 'twig', 'liquid', 'blade', 'php', 'jinja', 'jinja2', 'django', 'handlebars', 'hbs', 'ftl', 'freemarker', 'xml', 'svg'];
      if (!htmlish.includes(lang)) continue;
      const code = match[2];
      for (const attr of code.matchAll(/\b(up-[a-z0-9-]+)/g)) {
        const name = attr[1];
        const rest = code.slice(attr.index + attr[0].length);
        const bare = !/^\s*=/.test(rest);
        const entry = usage.get(name) ?? { bare: 0, valued: 0 };
        if (bare) entry.bare++;
        else entry.valued++;
        usage.set(name, entry);
      }
    }
  }
  return usage;
}

function parseSelectorPage(text, url) {
  const { meta, body: rawBody } = parseFrontMatter(text);
  const name = String(meta.name ?? '');
  if (!name.startsWith(':')) return undefined;
  const body = stripNavs(rawBody).replace(/\r\n/g, '\n');
  const afterH1 = body.replace(/^#\s+.*$/m, '');
  const proseEnd = afterH1.search(/^(##\s|---\s*$)/m);
  const proseRaw = stripFencedBlocks(proseEnd >= 0 ? afterH1.slice(0, proseEnd) : afterH1);
  const paragraphs = proseRaw
    .split(/\n\s*\n/)
    .map((p) => stripMarkdown(p.trim()))
    .filter(Boolean);
  return {
    name,
    url: meta.url || url.replace(/\.md$/, ''),
    namespace: meta.parent,
    summary: cap(paragraphs[0] ?? '', 280),
    description: cap(paragraphs.join(' '), 1000),
  };
}

function sortObject(object) {
  const sorted = {};
  for (const key of Object.keys(object).sort()) sorted[key] = object[key];
  return sorted;
}

async function main() {
  const checkOnly = process.argv.includes('--check');
  const llms = await fetchText(`${BASE}/llms.txt`);
  const version = llms.match(/docs of Unpoly ([0-9][0-9A-Za-z.+-]*)/)?.[1] ?? '3.x';
  const namespaceUrls = [...new Set([...llms.matchAll(/https:\/\/unpoly\.com\/api\/[A-Za-z0-9._-]+\.md/g)].map((m) => m[0]))]
    .filter((url) => !url.endsWith('/formats.md'));
  namespaceUrls.push(`${BASE}/api/formats.md`);

  const attributeUrls = new Set();
  const selectorUrls = new Set();
  for (const url of namespaceUrls) {
    const text = await fetchText(url);
    for (const match of text.matchAll(/\]\((https:\/\/unpoly\.com\/api\/[^)#]+\.md)\)\s*\((HTML attribute|Target selector)\)/g)) {
      if (match[2] === 'HTML attribute') attributeUrls.add(match[1]);
      else selectorUrls.add(match[1]);
    }
  }

  const [attributePagesRaw, selectorPagesRaw] = await Promise.all([
    Promise.all([...attributeUrls].sort().map(async (url) => ({ url, text: await fetchText(url) }))),
    Promise.all([...selectorUrls].sort().map(async (url) => ({ url, text: await fetchText(url) }))),
  ]);

  const pages = attributePagesRaw
    .map(({ url, text }) => parseAttributePage(text, url))
    .filter((page) => page && page.baseName.startsWith('up-'));

  const pageDirectives = new Map();
  const valueVariants = new Map();
  for (const page of pages) {
    if (page.variantValue) {
      const list = valueVariants.get(page.baseName) ?? [];
      list.push({
        value: page.variantValue,
        summary: page.summary,
        description: page.description,
        url: page.url,
      });
      valueVariants.set(page.baseName, list);
    }
    const doc = {
      name: page.baseName,
      namespace: page.meta.parent,
      url: page.url,
      summary: page.summary,
      description: page.description,
      ...(page.example ? { exampleLanguage: page.example.language, example: page.example.code } : {}),
      ...(page.deprecated ? { deprecated: page.deprecated } : {}),
      ...(page.experimental ? { experimental: true } : {}),
      fromPage: true,
    };
    const existing = pageDirectives.get(page.baseName);
    if (!existing) {
      pageDirectives.set(page.baseName, doc);
    } else {
      // Multiple value-specific pages for the same attribute (e.g. up-fixed=top/bottom).
      if (!existing.summary && doc.summary) existing.summary = doc.summary;
      if (!existing.description && doc.description) existing.description = doc.description;
      if (!existing.example && doc.example) {
        existing.example = doc.example;
        existing.exampleLanguage = doc.exampleLanguage;
      }
      if (doc.variantValue && !existing.summary) existing.summary = doc.summary;
    }
  }

  // For attributes with multiple value-specific pages, build a neutral summary.
  for (const [name, variants] of valueVariants) {
    const doc = pageDirectives.get(name);
    const uniqueValues = [...new Set(variants.map((v) => v.value))];
    if (doc && uniqueValues.length > 0) {
      doc.valueVariants = uniqueValues;
      const first = variants[0];
      doc.summary = doc.summary || first.summary;
    }
  }

  const modifierDirectives = new Map();
  const modifierPriority = new Map();
  for (const page of pages) {
    for (const modifier of parseModifierAttributes(page)) {
      const priority = priorityForPage(page, modifier.name);
      const existingPriority = modifierPriority.get(modifier.name) ?? -1;
      if (priority < existingPriority) continue;
      const candidate = {
        name: modifier.name,
        namespace: page.meta.parent,
        url: modifier.url,
        summary: modifier.summary,
        description: modifier.description,
        ...(modifier.example ? { exampleLanguage: modifier.example.language, example: modifier.example.code } : {}),
        ...(modifier.defaultValue ? { defaultValue: modifier.defaultValue } : {}),
        ...(modifier.experimental ? { experimental: true } : {}),
        ...(modifier.deprecated ? { deprecated: { message: 'This attribute is deprecated.' } } : {}),
      };
      if (!modifierDirectives.has(modifier.name) || priority > existingPriority) {
        modifierDirectives.set(modifier.name, candidate);
        modifierPriority.set(modifier.name, priority);
      } else if (priority === existingPriority) {
        // Same rank: keep more complete copy without changing the chosen source page.
        const existing = modifierDirectives.get(modifier.name);
        if (!existing.defaultValue && candidate.defaultValue) existing.defaultValue = candidate.defaultValue;
        if (candidate.experimental) existing.experimental = true;
      }
    }
  }

  // Attributes only referenced in prose (e.g. up-on-fail-finished).
  const mentionDirectives = new Map();
  for (const page of pages) {
    for (const match of page.body.matchAll(/\[(up-[a-z0-9-]+)(?:=[^\]]+)?\]/g)) {
      const name = match[1];
      if (pageDirectives.has(name) || modifierDirectives.has(name) || mentionDirectives.has(name)) continue;
      const summary = nearMention(page.body, name);
      mentionDirectives.set(name, {
        name,
        namespace: page.meta.parent,
        url: `${page.url}#${name}`,
        summary: summary ?? '',
        description: summary ?? '',
      });
    }
  }

  const merged = new Map();
  for (const [name, doc] of modifierDirectives) merged.set(name, doc);
  for (const [name, doc] of mentionDirectives) {
    if (!merged.has(name)) merged.set(name, doc);
  }
  // Page docs win over modifier docs for the same attribute.
  for (const [name, doc] of pageDirectives) {
    const modifier = merged.get(name);
    const combined = { ...doc };
    if (modifier?.defaultValue && !combined.defaultValue) combined.defaultValue = modifier.defaultValue;
    if (modifier?.experimental) combined.experimental = true;
    if (!combined.summary && modifier?.summary) combined.summary = modifier.summary;
    if (!combined.description && modifier?.description) combined.description = modifier.description;
    merged.set(name, combined);
  }

  const usage = collectCodeFlagUsage(pages);
  const directives = {};
  for (const [name, doc] of [...merged].sort(([a], [b]) => a.localeCompare(b))) {
    const counts = usage.get(name) ?? { bare: 0, valued: 0 };
    const flag = FLAG_OVERRIDES.has(name) || (counts.bare > 0 && counts.valued === 0);
    const entry = {
      name,
      ...(doc.namespace ? { namespace: doc.namespace } : {}),
      url: doc.url,
      summary: doc.summary || '',
      description: doc.description || doc.summary || '',
      flag,
      ...(doc.defaultValue ? { defaultValue: doc.defaultValue } : {}),
      ...(doc.example ? { exampleLanguage: doc.exampleLanguage || 'html', example: doc.example } : {}),
      ...(doc.valueVariants ? { valueVariants: doc.valueVariants } : {}),
      ...(doc.experimental ? { experimental: true } : {}),
      ...(doc.deprecated ? { deprecated: doc.deprecated } : {}),
    };
    directives[name] = entry;
  }

  const selectors = {};
  for (const { url, text } of selectorPagesRaw) {
    const selector = parseSelectorPage(text, url);
    if (selector) selectors[selector.name] = selector;
  }

  const catalog = {
    unpolyVersion: version,
    source: BASE,
    directives: sortObject(directives),
    selectors: sortObject(selectors),
    valueVariants: sortObject(Object.fromEntries([...valueVariants].map(([name, values]) => [name, values.sort((a, b) => a.value.localeCompare(b.value))]))),
  };

  const json = JSON.stringify(catalog, null, 2) + '\n';
  if (checkOnly) {
    let current = '';
    try {
      current = await readFile(OUTPUT, 'utf8');
    } catch {
      // handled below
    }
    if (current !== json) {
      console.error(`Catalog is out of date. Run "npm run catalog:update" to refresh ${OUTPUT}.`);
      process.exit(1);
    }
    console.log(`Catalog is up to date (Unpoly ${version}).`);
    return;
  }

  await mkdir(dirname(OUTPUT), { recursive: true });
  await writeFile(OUTPUT, json);
  console.log(
    `Wrote ${Object.keys(directives).length} directives and ${Object.keys(selectors).length} selectors for Unpoly ${version} to ${OUTPUT}`,
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
