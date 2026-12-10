#!/usr/bin/env node
/**
 * Public-repo leak guard.
 * Runs automatically via .git/hooks/pre-push and `npm run guard`.
 * Fails hard if any file in this repo references private carry-sync internals
 * or looks like a credential/secret.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = process.cwd();

const FORBIDDEN_PATTERNS = [
  { name: 'private extension directory', re: /\b(?:entrypoints\/|lib\/recipes\/|lib\/engine\/|lib\/gateway\/|lib\/fix\/|lib\/license\/|lib\/older\/|lib\/telemetry\/)/i },
  { name: 'private secret / token', re: /(?:sk_live_|polar_oat_|ghp_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|BEGIN PRIVATE KEY)/ },
  { name: 'env file reference', re: /^\.env(\.|$)/ },
];

const IGNORE_DIRS = new Set(['.git', 'node_modules']);

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (IGNORE_DIRS.has(name)) continue;
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

const files = walk(ROOT);
const failures = [];

for (const file of files) {
  const rel = relative(ROOT, file);
  if (rel === 'scripts/guard.mjs') continue;
  if (/^\.env/i.test(rel)) {
    failures.push(`${rel}: forbidden .env file`);
    continue;
  }
  const text = readFileSync(file, 'utf8');
  for (const rule of FORBIDDEN_PATTERNS) {
    if (rule.re.test(text)) {
      failures.push(`${rel}: matched ${rule.name}`);
    }
  }
}

if (failures.length > 0) {
  console.error('PUBLIC REPO GUARD FAILED — refusing to proceed:\n' + failures.map(f => `  - ${f}`).join('\n'));
  process.exit(1);
}

console.log(`Public repo guard OK (${files.length} files scanned, 0 private references).`);
