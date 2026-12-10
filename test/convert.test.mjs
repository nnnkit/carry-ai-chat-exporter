import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { filenameForChat, parseExportJson, parseGeminiTakeoutHtml, renderChat } from '../src/convert.mjs';

test('parses ChatGPT conversation mapping tree along active path', () => {
  const sample = [
    {
      id: 'chat-123',
      title: 'SQLite vs Postgres',
      create_time: 1760000000,
      update_time: 1760000600,
      current_node: 'n3',
      mapping: {
        root: { id: 'root', parent: null, children: ['n1'], message: null },
        n1: { id: 'n1', parent: 'root', children: ['n2', 'n3'], message: { author: { role: 'user' }, create_time: 1760000010, content: { parts: ['Which database for a local app?'] } } },
        n2: { id: 'n2', parent: 'n1', children: [], message: { author: { role: 'assistant' }, create_time: 1760000020, content: { parts: ['Old regenerated branch'] } } },
        n3: { id: 'n3', parent: 'n1', children: [], message: { author: { role: 'assistant' }, create_time: 1760000030, metadata: { model_slug: 'gpt-4o' }, content: { parts: ['SQLite is the simplest embedded choice.'] } } },
      },
    },
  ];

  const chats = parseExportJson(sample);
  assert.equal(chats.length, 1);
  assert.equal(chats[0].provider, 'chatgpt');
  assert.equal(chats[0].turns[1].text, 'SQLite is the simplest embedded choice.');

  const obs = renderChat(chats[0], 'obsidian');
  assert.match(obs, /conversation_id: "chat-123"/);
  assert.match(obs, /## Your notes/);

  const plain = renderChat(chats[0], 'markdown');
  assert.doesNotMatch(plain, /^---/);
  assert.match(plain, /^# SQLite vs Postgres/);

  const html = renderChat(chats[0], 'html');
  assert.match(html, /<!DOCTYPE html>/);
  assert.match(html, /SQLite is the simplest embedded choice\./);

  const txt = renderChat(chats[0], 'txt');
  assert.match(txt, /\[You\]/);
  assert.match(txt, /\[ChatGPT\]/);
});

test('parses Claude conversations.json export', () => {
  const sample = [
    {
      uuid: 'claude-uuid-1',
      name: 'Obsidian frontmatter rules',
      created_at: '2026-10-03T09:14:22Z',
      updated_at: '2026-10-03T09:20:00Z',
      chat_messages: [
        { sender: 'human', text: 'Why does Obsidian show Type mismatch on dates?', created_at: '2026-10-03T09:14:22Z' },
        { sender: 'assistant', text: 'Use bare local ISO timestamps without a trailing Z.', created_at: '2026-10-03T09:15:00Z' },
      ],
    },
  ];

  const chats = parseExportJson(sample);
  assert.equal(chats.length, 1);
  assert.equal(chats[0].provider, 'claude');
  assert.match(renderChat(chats[0], 'obsidian'), /## Claude\n\nUse bare local ISO timestamps/);
});

test('parses Grok prod-grok-backend.json export', () => {
  const sample = {
    conversations: [
      {
        conversation: { id: 'grok-9', title: 'Hiking newsletter names', create_time: '2026-09-29T10:00:00Z' },
        responses: [
          { response: { sender: 'human', message: 'Suggest 3 hiking newsletter names.', create_time: { $date: { $numberLong: '1790676000000' } } } },
          { response: { sender: 'assistant', message: 'Trailhead Notes, Ridge Dispatch, Switchback Weekly.', create_time: { $date: { $numberLong: '1790676010000' } } } },
        ],
      },
    ],
  };

  const chats = parseExportJson(sample);
  assert.equal(chats.length, 1);
  assert.equal(chats[0].provider, 'grok');
  assert.match(renderChat(chats[0], 'obsidian'), /## Grok\n\nTrailhead Notes/);
});

test('parses Gemini Google Takeout MyActivity.html export', () => {
  const html = `
    <div class="outer-cell">
      <div class="content-cell">Prompted Plan a 3-day Lisbon budget<br>Sep 11, 2026, 2:15:00 PM UTC</div>
      <p>Here is a realistic 3-day Lisbon budget breakdown.</p>
    </div>
  `;
  const chats = parseGeminiTakeoutHtml(html);
  assert.equal(chats.length, 1);
  assert.equal(chats[0].provider, 'gemini');
  assert.equal(chats[0].turns.length, 2);
  assert.match(renderChat(chats[0], 'obsidian'), /## Gemini\n\nHere is a realistic 3-day Lisbon budget/);
});

test('CLI merges split conversations-000.json and supports --format html', () => {
  const dir = mkdtempSync(join(tmpdir(), 'carry-oss-test-'));
  const inDir = join(dir, 'in');
  const outDir = join(dir, 'out');
  try {
    execFileSync('mkdir', ['-p', inDir]);
    const mkChat = (updateTime, answer) => ({
      id: 'dup-1',
      title: 'Split Export Test',
      create_time: 1760000000,
      update_time: updateTime,
      current_node: 'a1',
      mapping: {
        u1: { id: 'u1', parent: null, children: ['a1'], message: { author: { role: 'user' }, create_time: 1760000001, content: { parts: ['Hello'] } } },
        a1: { id: 'a1', parent: 'u1', children: [], message: { author: { role: 'assistant' }, create_time: updateTime, content: { parts: [answer] } } },
      },
    });
    writeFileSync(join(inDir, 'conversations-000.json'), JSON.stringify([mkChat(1760000010, 'Older reply')]));
    writeFileSync(join(inDir, 'conversations-001.json'), JSON.stringify([mkChat(1760000090, 'Newer reply')]));

    const cliPath = resolve(process.cwd(), 'bin/cli.mjs');
    const out = execFileSync('node', [cliPath, inDir, outDir, '--format', 'html'], { encoding: 'utf8' });
    assert.match(out, /Converted 1 conversations \(html\) from 2 file\(s\)/);

    const expectedName = filenameForChat({ title: 'Split Export Test', createdAt: 1760000000 * 1000 }, 'html');
    const written = readFileSync(join(outDir, 'chatgpt', expectedName), 'utf8');
    assert.match(written, /Newer reply/);
    assert.match(written, /<!DOCTYPE html>/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
