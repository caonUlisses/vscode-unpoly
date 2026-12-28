import { minimatch } from 'minimatch';

export const DEFAULT_EXTENSIONS = [
  '.html',
  '.htm',
  '.erb',
  '.rhtml',
  '.ftl',
  '.ftlh',
  '.ftlx',
  '.jinja',
  '.jinja2',
  '.j2',
  '.twig',
  '.liquid',
  '.hbs',
  '.handlebars',
  '.mustache',
  '.njk',
  '.php',
  '.eex',
  '.heex',
];

export const DEFAULT_LANGUAGE_IDS = new Set([
  'html',
  'erb',
  'jinja',
  'jinja-html',
  'jinja2',
  'django-html',
  'htmldjango',
  'twig',
  'liquid',
  'handlebars',
  'hbs',
  'mustache',
  'ftl',
  'freemarker',
  'blade',
  'php',
  'nunjucks',
  'html-eex',
]);

export const DEFAULT_EXCLUDE = ['**/node_modules/**', '**/vendor/**', '**/.git/**'];

export interface DocumentLike {
  fsPath?: string;
  fileName?: string;
  languageId?: string;
}

export interface FileFilterOptions {
  include?: string[];
  exclude?: string[];
}

function matchesGlob(posixPath: string, pattern: string): boolean {
  const normalized = pattern.replace(/\\/g, '/');
  if (minimatch(posixPath, normalized, { dot: true })) return true;
  if (!normalized.includes('/')) {
    const base = posixPath.slice(posixPath.lastIndexOf('/') + 1);
    return minimatch(base, normalized, { dot: true });
  }
  return false;
}

export function isSupportedDocument(doc: DocumentLike, options: FileFilterOptions = {}): boolean {
  const path = (doc.fsPath ?? doc.fileName ?? '').replace(/\\/g, '/');
  const lowerPath = path.toLowerCase();
  const exclude = options.exclude ?? DEFAULT_EXCLUDE;
  if (path) {
    for (const pattern of exclude) {
      if (pattern && matchesGlob(path, pattern)) return false;
    }
  }
  const include = options.include ?? [];
  if (path) {
    for (const pattern of include) {
      if (pattern && matchesGlob(path, pattern)) return true;
    }
  }
  if (lowerPath && DEFAULT_EXTENSIONS.some((extension) => lowerPath.endsWith(extension))) return true;
  if (doc.languageId && DEFAULT_LANGUAGE_IDS.has(doc.languageId.toLowerCase())) return true;
  return false;
}
