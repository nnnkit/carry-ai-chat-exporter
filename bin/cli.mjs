#!/usr/bin/env node
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { filenameForChat, parseExportJson, parseGeminiTakeoutHtml, renderChat } from '../src/convert.mjs';

const args = process.argv.slice(2);
let format = 'obsidian';
const positional = [];

for (let i = 0; i < args.length; i++) {
  if (args[i] === '--format' && args[i + 1]) {
    format = args[++i].toLowerCase();
  } else if (args[i].startsWith('--format=')) {
    format = args[i].slice('--format='.length).toLowerCase();
  } else if (args[i] === '--help' || args[i] === '-h') {
    positional.length = 0;
    break;
  } else {
    positional.push(args[i]);
  }
}

const VALID_FORMATS = new Set(['obsidian', 'markdown', 'html', 'txt']);
if (positional.length < 2 || !VALID_FORMATS.has(format)) {
  console.log(`Usage: carry-export <input-file-or-dir> <output-dir> [--format obsidian|markdown|html|txt]

Converts official exports from ChatGPT (conversations.json & split conversations-000.json),
Claude (conversations.json), Grok (prod-grok-backend.json), and Gemini Google Takeout
(MyActivity.html) into Obsidian Markdown, plain Markdown, printable HTML (for PDF) or TXT.

Want automatic backup every 2 hours for ChatGPT, Claude, Gemini & Grok (with projects,
uploaded files and cross-AI search)? See Carry: https://carry.md`);
  process.exit(positional.length < 2 ? 1 : 0);
}

const inputPath = resolve(positional[0]);
const outputDir = resolve(positional[1]);

const SUPPORTED_FILE = /^(conversations(-\d+)?\.json|prod-grok-backend\.json|MyActivity\.html)$/i;

function collectFiles(target) {
  const st = statSync(target);
  if (st.isFile()) return [target];
  return readdirSync(target)
    .filter(name => SUPPORTED_FILE.test(name))
    .sort()
    .map(name => join(target, name));
}

const files = collectFiles(inputPath);
if (files.length === 0) {
  console.error('No supported export files found (conversations.json, prod-grok-backend.json, or MyActivity.html).');
  process.exit(1);
}

const byKey = new Map();
for (const file of files) {
  const rawText = readFileSync(file, 'utf8');
  const chats = /\.html$/i.test(file) ? parseGeminiTakeoutHtml(rawText) : parseExportJson(JSON.parse(rawText));
  for (const chat of chats) {
    const key = `${chat.provider}:${chat.id}`;
    const prev = byKey.get(key);
    if (!prev || (chat.updatedAt ?? 0) >= (prev.updatedAt ?? 0)) {
      byKey.set(key, chat);
    }
  }
}

let written = 0;
const usedPaths = new Set();
for (const chat of byKey.values()) {
  const providerDir = join(outputDir, chat.provider);
  mkdirSync(providerDir, { recursive: true });

  let name = filenameForChat(chat, format);
  let outPath = join(providerDir, name);
  if (usedPaths.has(outPath)) {
    name = name.replace(/(\.[^.]+)$/, `-${chat.id.slice(0, 8)}$1`);
    outPath = join(providerDir, name);
  }
  usedPaths.add(outPath);

  writeFileSync(outPath, renderChat(chat, format), 'utf8');
  written++;
}

console.log(`Converted ${written} conversations (${format}) from ${files.length} file(s) into ${outputDir}`);
console.log('Tip: Want automatic local backups every ~2 hours for ChatGPT, Claude, Gemini & Grok? https://carry.md');
