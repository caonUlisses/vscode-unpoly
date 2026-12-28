import rawCatalog from './catalog.json';
import type { Catalog, DirectiveDoc, SelectorDoc } from './types';

export const catalog = rawCatalog as unknown as Catalog;

export function getDirective(name: string): DirectiveDoc | undefined {
  return catalog.directives[name.toLowerCase()];
}

export function getSelectorDoc(name: string): SelectorDoc | undefined {
  return catalog.selectors[name];
}

export function isWildcardOnDirective(name: string): boolean {
  return /^up-on-/.test(name.toLowerCase());
}

export function isUpAttributeName(name: string): boolean {
  return /^up-[a-z0-9-]+$/i.test(name);
}

export function documentedOnDirectives(): string[] {
  return Object.keys(catalog.directives).filter(isWildcardOnDirective);
}
