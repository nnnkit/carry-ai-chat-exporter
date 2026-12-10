/**
 * Standalone, zero-dependency converter for official ChatGPT, Claude, Grok
 * and Gemini (Google Takeout) exports into Obsidian, plain Markdown, printable
 * HTML (for PDF) or plain TXT.
 *
 * Maintained by Carry (https://carry.md).
 */

function isRecord(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function nonblank(value) {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined;
}

function toEpochMs(value) {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
    return value < 1e12 ? Math.round(value * 1000) : Math.round(value);
  }
  if (isRecord(value) && isRecord(value.$date) && value.$date.$numberLong) {
    const n = Number(value.$date.$numberLong);
    return Number.isFinite(n) && n > 0 ? n : undefined;
  }
  if (typeof value === 'string' && value.trim()) {
    const parsed = Date.parse(value);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return undefined;
}

export function formatObsidianTimestamp(ms) {
  const d = new Date(ms);
  const pad = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export function formatDatePrefix(ms) {
  const d = new Date(ms);
  const pad = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function slugify(title) {
  const clean = (title || 'untitled')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return clean || 'untitled';
}

function yamlEscape(value) {
  return `"${String(value).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

function htmlEscape(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function decodeHtmlEntities(str) {
  return str
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

// ---- ChatGPT (conversations.json & split conversations-000.json) ----

function chatgptActivePath(raw) {
  const mapping = raw.mapping;
  if (!isRecord(mapping)) return [];

  let cursor = nonblank(raw.current_node);
  if (!cursor || !isRecord(mapping[cursor])) {
    let latestId;
    let latestTime = -1;
    for (const [id, node] of Object.entries(mapping)) {
      if (!isRecord(node)) continue;
      const children = Array.isArray(node.children) ? node.children : [];
      if (children.length > 0) continue;
      const t = toEpochMs(node.message?.create_time) ?? 0;
      if (t >= latestTime) {
        latestTime = t;
        latestId = id;
      }
    }
    cursor = latestId;
  }

  const visited = new Set();
  const chain = [];
  while (cursor && !visited.has(cursor)) {
    visited.add(cursor);
    const node = mapping[cursor];
    if (!isRecord(node)) break;
    chain.push(node);
    cursor = nonblank(node.parent);
  }
  chain.reverse();
  return chain;
}

function chatgptExtractText(message) {
  const content = message?.content;
  if (!isRecord(content)) return '';
  if (Array.isArray(content.parts)) {
    return content.parts
      .map(part => (typeof part === 'string' ? part : isRecord(part) && typeof part.text === 'string' ? part.text : ''))
      .filter(Boolean)
      .join('\n\n')
      .trim();
  }
  if (typeof content.text === 'string') return content.text.trim();
  return '';
}

export function parseChatGPTExport(records) {
  const chats = [];
  for (const raw of records) {
    if (!isRecord(raw) || !isRecord(raw.mapping)) continue;
    const id = nonblank(raw.conversation_id) ?? nonblank(raw.id);
    if (!id) continue;

    const turns = [];
    for (const node of chatgptActivePath(raw)) {
      const msg = node.message;
      if (!isRecord(msg)) continue;
      const role = msg.author?.role;
      if (role !== 'user' && role !== 'assistant') continue;
      if (msg.metadata?.is_visually_hidden_from_conversation) continue;
      const text = chatgptExtractText(msg);
      if (!text) continue;
      turns.push({
        role,
        at: toEpochMs(msg.create_time),
        model: role === 'assistant' ? nonblank(msg.metadata?.model_slug) : undefined,
        text,
      });
    }
    if (turns.length === 0) continue;

    chats.push({
      provider: 'chatgpt',
      id,
      title: nonblank(raw.title) ?? 'Untitled',
      createdAt: toEpochMs(raw.create_time) ?? turns[0].at,
      updatedAt: toEpochMs(raw.update_time) ?? turns[turns.length - 1].at,
      turns,
    });
  }
  return chats;
}

// ---- Claude (conversations.json) ----

function claudeExtractText(msg) {
  if (typeof msg.text === 'string' && msg.text.trim()) return msg.text.trim();
  if (Array.isArray(msg.content)) {
    return msg.content
      .map(block => (isRecord(block) && block.type === 'text' && typeof block.text === 'string' ? block.text : ''))
      .filter(Boolean)
      .join('\n\n')
      .trim();
  }
  return '';
}

export function parseClaudeExport(records) {
  const chats = [];
  for (const raw of records) {
    if (!isRecord(raw) || !Array.isArray(raw.chat_messages)) continue;
    const id = nonblank(raw.uuid) ?? nonblank(raw.id);
    if (!id) continue;

    const turns = [];
    for (const msg of raw.chat_messages) {
      if (!isRecord(msg)) continue;
      const role = msg.sender === 'human' ? 'user' : msg.sender === 'assistant' ? 'assistant' : undefined;
      if (!role) continue;
      const text = claudeExtractText(msg);
      if (!text) continue;
      turns.push({ role, at: toEpochMs(msg.created_at), text });
    }
    if (turns.length === 0) continue;

    chats.push({
      provider: 'claude',
      id,
      title: nonblank(raw.name) ?? 'Untitled',
      createdAt: toEpochMs(raw.created_at) ?? turns[0].at,
      updatedAt: toEpochMs(raw.updated_at) ?? turns[turns.length - 1].at,
      turns,
    });
  }
  return chats;
}

// ---- Grok (prod-grok-backend.json) ----

export function parseGrokExport(parsed) {
  const list = isRecord(parsed) && Array.isArray(parsed.conversations)
    ? parsed.conversations
    : Array.isArray(parsed)
      ? parsed
      : [];
  const chats = [];

  for (const entry of list) {
    if (!isRecord(entry)) continue;
    const conv = isRecord(entry.conversation) ? entry.conversation : entry;
    const responses = Array.isArray(entry.responses) ? entry.responses : [];
    const id = nonblank(conv.id) ?? nonblank(conv.conversation_id);
    if (!id || responses.length === 0) continue;

    const turns = [];
    for (const item of responses) {
      const r = isRecord(item?.response) ? item.response : item;
      if (!isRecord(r)) continue;
      const sender = String(r.sender || '').toLowerCase();
      const role = sender === 'human' || sender === 'user' ? 'user' : sender === 'assistant' || sender === 'grok' ? 'assistant' : undefined;
      if (!role) continue;
      const text = nonblank(r.message) ?? nonblank(r.text);
      if (!text) continue;
      turns.push({ role, at: toEpochMs(r.create_time), text });
    }
    if (turns.length === 0) continue;

    chats.push({
      provider: 'grok',
      id,
      title: nonblank(conv.title) ?? turns[0].text.slice(0, 60),
      createdAt: toEpochMs(conv.create_time) ?? turns[0].at,
      updatedAt: toEpochMs(conv.modify_time) ?? turns[turns.length - 1].at,
      turns,
    });
  }
  return chats;
}

// ---- Gemini (Google Takeout MyActivity.html) ----

export function parseGeminiTakeoutHtml(html) {
  const chats = [];
  const cells = html.split(/<div class="outer-cell[^"]*">/i).slice(1);
  let idx = 0;
  for (const cell of cells) {
    const promptMatch = cell.match(/Prompted\s+([\s\S]*?)<br/i);
    if (!promptMatch) continue;
    const promptText = decodeHtmlEntities(promptMatch[1].replace(/<[^>]+>/g, '')).trim();
    if (!promptText) continue;

    // Extract response paragraphs after the timestamp line if present
    const paragraphs = [...cell.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)]
      .map(m => decodeHtmlEntities(m[1].replace(/<[^>]+>/g, '')).trim())
      .filter(Boolean);
    const replyText = paragraphs.join('\n\n').trim();

    const dateMatch = cell.match(/<br\s*\/?>\s*([A-Z][a-z]{2}\s+\d{1,2},\s+\d{4}[^<]*)</i);
    const at = dateMatch ? toEpochMs(dateMatch[1].trim()) : undefined;

    const turns = [{ role: 'user', at, text: promptText }];
    if (replyText) turns.push({ role: 'assistant', at, text: replyText });

    idx++;
    chats.push({
      provider: 'gemini',
      id: `takeout-${idx}`,
      title: promptText.slice(0, 60),
      createdAt: at,
      updatedAt: at,
      turns,
    });
  }
  return chats;
}

export function parseExportJson(parsed) {
  if (isRecord(parsed) && Array.isArray(parsed.conversations)) {
    return parseGrokExport(parsed);
  }
  if (!Array.isArray(parsed)) return [];
  if (parsed.some(item => isRecord(item) && isRecord(item.mapping))) {
    return parseChatGPTExport(parsed);
  }
  if (parsed.some(item => isRecord(item) && Array.isArray(item.chat_messages))) {
    return parseClaudeExport(parsed);
  }
  if (parsed.some(item => isRecord(item) && Array.isArray(item.responses))) {
    return parseGrokExport(parsed);
  }
  return [];
}

const PROVIDER_LABELS = {
  chatgpt: 'ChatGPT',
  claude: 'Claude',
  gemini: 'Gemini',
  grok: 'Grok',
};

export function renderChat(chat, format = 'obsidian') {
  const aiLabel = PROVIDER_LABELS[chat.provider] ?? 'Assistant';

  if (format === 'txt') {
    const lines = [chat.title, '='.repeat(Math.min(chat.title.length, 60)), ''];
    for (const turn of chat.turns) {
      lines.push(`[${turn.role === 'user' ? 'You' : aiLabel}]`, turn.text, '');
    }
    return lines.join('\n');
  }

  if (format === 'html') {
    const turnsHtml = chat.turns
      .map(turn => `<section><h2>${turn.role === 'user' ? 'You' : aiLabel}</h2><pre>${htmlEscape(turn.text)}</pre></section>`)
      .join('\n');
    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${htmlEscape(chat.title)}</title>
<style>
body{max-width:760px;margin:32px auto;padding:0 20px;font:15px/1.6 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:#1c1b19}
h1{font-size:24px;margin-bottom:4px}
.meta{color:#6a665e;font-size:13px;margin-bottom:24px}
h2{font-size:14px;text-transform:uppercase;letter-spacing:.04em;color:#4a4740;margin:20px 0 6px}
pre{white-space:pre-wrap;word-wrap:break-word;font:inherit;margin:0;padding:12px 14px;background:#f7f5f0;border-radius:8px}
@media print{body{margin:0;max-width:none}pre{background:#fff;border:1px solid #ddd}}
</style>
</head>
<body>
<h1>${htmlEscape(chat.title)}</h1>
<div class="meta">${aiLabel}${chat.createdAt ? ` · ${formatObsidianTimestamp(chat.createdAt)}` : ''}</div>
${turnsHtml}
</body>
</html>\n`;
  }

  if (format === 'markdown') {
    const lines = [`# ${chat.title}`, ''];
    for (const turn of chat.turns) {
      lines.push(turn.role === 'user' ? '## You' : `## ${aiLabel}`, '', turn.text, '');
    }
    return lines.join('\n');
  }

  // Default: 'obsidian'
  const lines = ['---'];
  lines.push(`conversation_id: ${yamlEscape(chat.id)}`);
  lines.push(`provider: ${chat.provider}`);
  lines.push(`title: ${yamlEscape(chat.title)}`);
  lines.push(`aliases:`);
  lines.push(`  - ${yamlEscape(chat.title)}`);
  if (chat.createdAt) lines.push(`created: ${formatObsidianTimestamp(chat.createdAt)}`);
  if (chat.updatedAt) lines.push(`updated: ${formatObsidianTimestamp(chat.updatedAt)}`);
  lines.push('---', '');
  lines.push(`# ${chat.title}`, '');

  for (const turn of chat.turns) {
    lines.push(turn.role === 'user' ? '## You' : `## ${aiLabel}`, '', turn.text, '');
  }

  lines.push('---', '', '## Your notes', '');
  return lines.join('\n');
}

export function renderMarkdown(chat) {
  return renderChat(chat, 'obsidian');
}

export function filenameForChat(chat, format = 'obsidian') {
  const prefix = chat.createdAt ? formatDatePrefix(chat.createdAt) : '0000-00-00';
  const ext = format === 'html' ? 'html' : format === 'txt' ? 'txt' : 'md';
  return `${prefix}-${slugify(chat.title)}.${ext}`;
}
