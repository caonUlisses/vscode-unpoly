import fs from 'node:fs';
import { defineConfig } from '@vscode/test-cli';

const localCode = '/usr/share/code/code';
const installation = fs.existsSync(localCode)
  ? { useInstallation: { fromPath: localCode } }
  : { version: 'stable' };

export default defineConfig({
  files: 'test/integration/**/*.test.js',
  extensionDevelopmentPath: '.',
  ...installation,
  launchArgs: ['--disable-workspace-trust', '--skip-welcome', '--skip-release-notes', '--disable-gpu'],
  mocha: { timeout: 30000, ui: 'tdd' },
});
