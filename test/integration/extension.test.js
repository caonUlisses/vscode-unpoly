const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vscode = require('vscode');

const EXTENSION_ID = 'ulisses.unpoly-intellisense';
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'unpoly-intellisense-it-'));

let counter = 0;
let extension;

function fixturePath(extensionSuffix) {
  counter += 1;
  return path.join(tmpDir, `fixture-${counter}${extensionSuffix}`);
}

async function openTemp(extensionSuffix, content) {
  const file = fixturePath(extensionSuffix);
  fs.writeFileSync(file, content, 'utf8');
  return vscode.workspace.openTextDocument(vscode.Uri.file(file));
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitFor(check, timeoutMs = 5000, intervalMs = 80) {
  const deadline = Date.now() + timeoutMs;
  let lastError;
  while (Date.now() < deadline) {
    try {
      const value = await check();
      if (value) return value;
    } catch (error) {
      lastError = error;
    }
    await sleep(intervalMs);
  }
  if (lastError) throw lastError;
  throw new Error('Timed out waiting for condition');
}

async function getCompletions(document, offset) {
  const result = await vscode.commands.executeCommand(
    'vscode.executeCompletionItemProvider',
    document.uri,
    document.positionAt(offset),
  );
  return result?.items ?? [];
}

function insertTextOf(item) {
  if (typeof item.insertText === 'string') return item.insertText;
  if (item.insertText && typeof item.insertText.value === 'string') return item.insertText.value;
  return item.textEdit?.newText;
}

function isUnpolyCompletion(item) {
  const documentation = typeof item.documentation === 'string' ? item.documentation : item.documentation?.value;
  return typeof documentation === 'string' && documentation.includes('unpoly.com');
}

function hoverText(hovers) {
  return (hovers ?? [])
    .map((hover) => (hover.contents ?? []).map((content) => (typeof content === 'string' ? content : content.value)).join('\n'))
    .join('\n');
}

suite('Unpoly IntelliSense (Extension Host)', () => {
  suiteSetup(async () => {
    extension = vscode.extensions.getExtension(EXTENSION_ID);
    assert.ok(extension, `Extension ${EXTENSION_ID} should be installed in the test host`);
    await extension.activate();
  });

  suiteTeardown(async () => {
    await vscode.commands.executeCommand('workbench.action.closeAllEditors');
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  test('activates', () => {
    assert.equal(extension.isActive, true);
  });

  test('completes directives in a .ftl file opened as plain text', async () => {
    const document = await openTemp('.ftl', '<#if user><div up-</#if>');
    assert.equal(document.languageId, 'plaintext');
    const offset = document.getText().indexOf('up-') + 3;
    const items = await getCompletions(document, offset);
    const labels = items.map((item) => item.label);
    assert.ok(labels.includes('up-target'), `expected up-target in ${labels.join(', ')}`);
    assert.ok(labels.includes('up-follow'));
    assert.ok(labels.includes('up-poll'));

    const target = items.find((item) => item.label === 'up-target');
    assert.equal(insertTextOf(target), 'up-target="$1"');
    assert.match(String(target.detail), /target selector/);
    assert.match(String(target.documentation?.value ?? target.documentation), /unpoly\.com/);
  });

  test('completes directives in an .erb file with template expressions', async () => {
    const document = await openTemp('.html.erb', '<a href="<%= path %>" up-tar');
    const offset = document.getText().length;
    const labels = (await getCompletions(document, offset)).map((item) => item.label);
    assert.ok(labels.includes('up-target'));
    assert.ok(!labels.includes('up-follow'));
  });

  test('completes directives in a .blade.php file and skips template expressions', async () => {
    const document = await openTemp(
      '.blade.php',
      '@if($user)<button @class(["a" => $x]) up-acc</button>@endif',
    );
    const offset = document.getText().indexOf('up-acc') + 'up-acc'.length;
    const labels = (await getCompletions(document, offset)).map((item) => item.label);
    assert.ok(labels.includes('up-accept'));
  });

  test('does not complete inside template expressions or comments', async () => {
    const document = await openTemp('.html.erb', '<a up-target="<%= selector %>" up-"><%# <div up-bad></div> %></a>');
    const text = document.getText();
    const maskedOffset = text.indexOf('selector');
    const maskedItems = await getCompletions(document, maskedOffset);
    assert.equal(maskedItems.filter(isUnpolyCompletion).length, 0);
  });

  test('completes values and layer modes in .html', async () => {
    const document = await openTemp('.html', '<a up-layer="new "></a>');
    const offset = document.getText().indexOf('new ') + 'new '.length;
    const labels = (await getCompletions(document, offset)).map((item) => item.label);
    assert.deepEqual(labels, ['modal', 'drawer', 'popup', 'cover']);

    const methodDocument = await openTemp('.html', '<a up-method="p"></a>');
    const methodOffset = methodDocument.getText().indexOf('"p"') + 2;
    const methodLabels = (await getCompletions(methodDocument, methodOffset)).map((item) => item.label);
    assert.deepEqual(methodLabels, ['post', 'put', 'patch']);
  });

  test('completes transition and animation values', async () => {
    const transitionDocument = await openTemp('.html', '<a up-transition="move-"></a>');
    const transitionOffset = transitionDocument.getText().indexOf('move-') + 'move-'.length;
    const transitionLabels = (await getCompletions(transitionDocument, transitionOffset)).map((item) => item.label);
    assert.deepEqual(transitionLabels, ['move-up', 'move-down', 'move-left', 'move-right']);

    const compoundDocument = await openTemp('.html', '<a up-transition="move-to-bottom/"></a>');
    const compoundOffset = compoundDocument.getText().indexOf('/') + 1;
    const compoundLabels = (await getCompletions(compoundDocument, compoundOffset)).map((item) => item.label);
    assert.ok(compoundLabels.includes('fade-in'), `expected fade-in in ${compoundLabels.join(', ')}`);
    assert.ok(compoundLabels.includes('move-from-right'));

    const animationDocument = await openTemp('.html', '<a up-animation="fade-"></a>');
    const animationOffset = animationDocument.getText().indexOf('fade-') + 'fade-'.length;
    const animationLabels = (await getCompletions(animationDocument, animationOffset)).map((item) => item.label);
    assert.deepEqual(animationLabels, ['fade-in', 'fade-out']);
  });

  test('completes selector pseudo-classes and document symbols', async () => {
    const document = await openTemp('.html', '<div id="content"><span class="card"></span><a up-target=":ma"></a></div>');
    const offset = document.getText().indexOf(':ma') + 3;
    const selectorLabels = (await getCompletions(document, offset)).map((item) => item.label);
    assert.deepEqual(selectorLabels, [':main', ':maybe']);

    const openValue = document.getText().indexOf('up-target="') + 'up-target="'.length;
    const openLabels = (await getCompletions(document, openValue)).map((item) => item.label);
    assert.ok(openLabels.includes('#content'));
    assert.ok(openLabels.includes('.card'));
  });

  test('shows hover documentation for directives and values', async () => {
    const document = await openTemp('.ftl', '<div up-poll></div><a up-method="get"></a>');
    const text = document.getText();
    const pollHover = await vscode.commands.executeCommand(
      'vscode.executeHoverProvider',
      document.uri,
      document.positionAt(text.indexOf('up-poll') + 3),
    );
    const pollText = hoverText(pollHover);
    assert.match(pollText, /reloaded from the server periodically/);
    assert.match(pollText, /unpoly\.com\/api\/up-poll/);

    const methodHover = await vscode.commands.executeCommand(
      'vscode.executeHoverProvider',
      document.uri,
      document.positionAt(text.indexOf('get') + 1),
    );
    const methodText = hoverText(methodHover);
    assert.match(methodText, /up-method=get/);
    assert.match(methodText, /GET/);
  });

  test('reports unknown and deprecated directives with quick fixes', async () => {
    const unknownDocument = await openTemp('.erb', '<div up-targe=".x"></div>');
    const diagnostics = await waitFor(() => {
      const current = vscode.languages.getDiagnostics(unknownDocument.uri);
      return current.length > 0 ? current : undefined;
    });
    assert.equal(diagnostics.length, 1);
    const unknown = diagnostics[0];
    assert.equal(unknown.source, 'Unpoly');
    assert.match(unknown.message, /Unknown Unpoly directive 'up-targe'\. Did you mean 'up-target'\?/);

    const actions = await vscode.commands.executeCommand(
      'vscode.executeCodeActionProvider',
      unknownDocument.uri,
      unknown.range,
      vscode.CodeActionKind.QuickFix.value,
    );
    const fix = (actions ?? []).find((action) => /up-target/.test(action.title));
    assert.ok(fix, `expected a quick fix, got: ${(actions ?? []).map((action) => action.title).join(', ')}`);
    assert.ok(fix.edit, 'quick fix should carry a workspace edit');
    const applied = await vscode.workspace.applyEdit(fix.edit);
    assert.equal(applied, true);
    await waitFor(() => unknownDocument.getText().includes('up-target=".x"'));
    assert.equal(unknownDocument.getText(), '<div up-target=".x"></div>');

    const deprecatedDocument = await openTemp('.blade.php', '<a href="/" up-drawer>Menu</a>');
    const deprecated = await waitFor(() => {
      const current = vscode.languages.getDiagnostics(deprecatedDocument.uri);
      return current.length > 0 ? current : undefined;
    });
    assert.equal(deprecated.length, 1);
    assert.match(deprecated[0].message, /up-drawer is deprecated/);
    assert.match(deprecated[0].message, /up-layer="new drawer"/);
  });

  test('does not report diagnostics in comments, scripts or template expressions', async () => {
    const document = await openTemp(
      '.html.erb',
      '<%# <div up-bad> %><!-- <div up-bad> --><script>const x = "<div up-bad>";</script><div up-poll></div>',
    );
    await sleep(450);
    assert.deepEqual(vscode.languages.getDiagnostics(document.uri), []);
  });

  test('supports untitled HTML documents and ignores unsupported files', async () => {
    const untitled = await vscode.workspace.openTextDocument({ language: 'html', content: '<div up-bad></div>' });
    const untitledDiagnostics = await waitFor(() => {
      const current = vscode.languages.getDiagnostics(untitled.uri);
      return current.length > 0 ? current : undefined;
    });
    assert.equal(untitledDiagnostics.length, 1);
    assert.equal(untitledDiagnostics[0].source, 'Unpoly');

    const ruby = await openTemp('.rb', '<div up-targe></div>');
    const offset = ruby.getText().indexOf('up-targe') + 3;
    const rubyItems = await getCompletions(ruby, offset);
    assert.equal(rubyItems.filter(isUnpolyCompletion).length, 0);
    await sleep(450);
    assert.deepEqual(vscode.languages.getDiagnostics(ruby.uri), []);
  });
});
