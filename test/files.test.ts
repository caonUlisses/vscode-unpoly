import { describe, expect, it } from 'vitest';
import { isSupportedDocument } from '../src/core/files';

describe('document filtering', () => {
  it('supports HTML and the documented template extensions', () => {
    for (const path of [
      '/app/index.html',
      '/app/page.htm',
      '/app/views/users/index.html.erb',
      '/app/views/users/index.erb',
      '/app/views/users/index.rhtml',
      '/app/templates/page.ftl',
      '/app/templates/page.ftlh',
      '/app/templates/page.ftlx',
      '/app/templates/page.jinja',
      '/app/templates/page.jinja2',
      '/app/templates/page.j2',
      '/app/templates/page.twig',
      '/app/templates/page.liquid',
      '/app/templates/page.hbs',
      '/app/templates/page.mustache',
      '/app/templates/page.njk',
      '/app/views/page.blade.php',
      '/app/views/page.php',
      '/app/templates/page.eex',
      '/app/templates/page.heex',
    ]) {
      expect(isSupportedDocument({ fsPath: path, languageId: 'plaintext' }), path).toBe(true);
    }
  });

  it('supports files by language id, including untitled buffers and unknown extensions', () => {
    expect(isSupportedDocument({ fsPath: '/app/page.tpl', languageId: 'html' })).toBe(true);
    expect(isSupportedDocument({ fsPath: '', languageId: 'html' })).toBe(true);
    expect(isSupportedDocument({ fsPath: '/app/page.txt', languageId: 'jinja' })).toBe(true);
    expect(isSupportedDocument({ fsPath: '/app/page.txt', languageId: 'django-html' })).toBe(true);
    expect(isSupportedDocument({ fsPath: '/app/page.txt', languageId: 'blade' })).toBe(true);
    expect(isSupportedDocument({ fsPath: '/app/page.txt', languageId: 'freemarker' })).toBe(true);
  });

  it('does not claim unrelated files', () => {
    for (const path of ['/app/app.js', '/app/app.ts', '/app/model.rb', '/app/README.md', '/app/style.css', '/app/package.json']) {
      expect(isSupportedDocument({ fsPath: path, languageId: 'plaintext' }), path).toBe(false);
    }
    expect(isSupportedDocument({ fsPath: '/app/model.rb', languageId: 'ruby' })).toBe(false);
  });

  it('supports extra include globs and excludes vendored files by default', () => {
    expect(isSupportedDocument({ fsPath: '/app/views/page.tpl', languageId: 'plaintext' })).toBe(false);
    expect(
      isSupportedDocument({ fsPath: '/app/views/page.tpl', languageId: 'plaintext' }, { include: ['**/*.tpl'] }),
    ).toBe(true);
    expect(
      isSupportedDocument({ fsPath: '/app/views/page.tpl', languageId: 'plaintext' }, { include: ['*.tpl'] }),
    ).toBe(true);
    expect(isSupportedDocument({ fsPath: '/app/node_modules/pkg/page.html', languageId: 'html' })).toBe(false);
    expect(isSupportedDocument({ fsPath: '/app/vendor/bundle/page.html.erb', languageId: 'erb' })).toBe(false);
    expect(isSupportedDocument({ fsPath: '/app/.git/page.html', languageId: 'html' })).toBe(false);
    expect(
      isSupportedDocument({ fsPath: '/app/build/page.html', languageId: 'html' }, { exclude: ['**/build/**'] }),
    ).toBe(false);
    expect(
      isSupportedDocument({ fsPath: '/app/node_modules/pkg/page.html', languageId: 'html' }, { exclude: [] }),
    ).toBe(true);
  });

  it('handles Windows-style paths', () => {
    expect(isSupportedDocument({ fsPath: 'C:\\app\\views\\page.blade.php', languageId: 'plaintext' })).toBe(true);
    expect(isSupportedDocument({ fsPath: 'C:\\app\\vendor\\page.html', languageId: 'html' })).toBe(false);
  });
});
