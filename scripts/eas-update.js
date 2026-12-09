#!/usr/bin/env node
/**
 * Publish an over-the-air update to installed apps (channel "preview").
 *
 *   npm run update -- "Opis izmene"
 *
 * `eas update --environment preview` does not read .env.local, so the public Supabase
 * URL + publishable key would be missing from the bundle and recipe sync would stop.
 * This script loads .env.local into the process environment first, then runs eas update.
 */
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const envFile = path.join(__dirname, '..', '.env.local');
const env = { ...process.env };
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !line.trimStart().startsWith('#')) env[m[1]] = m[2];
  }
}
for (const name of ['EXPO_PUBLIC_SUPABASE_URL', 'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY']) {
  if (!env[name]) {
    console.error(`Nedostaje ${name} u .env.local – bez njega aplikacija ne bi preuzimala nove recepte.`);
    process.exit(1);
  }
}

const text = process.argv.slice(2).join(' ').replace(/"/g, "'") || 'Azuriranje';
// On Windows the command goes through a shell, so the message must be quoted to stay one argument.
const message = process.platform === 'win32' ? `"${text}"` : text;
const result = spawnSync(
  'npx',
  ['eas-cli@latest', 'update', '--channel', 'preview', '--environment', 'preview', '--non-interactive', '--message', message],
  { stdio: 'inherit', env, shell: process.platform === 'win32' },
);
process.exit(result.status ?? 1);
