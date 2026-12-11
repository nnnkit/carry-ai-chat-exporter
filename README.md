# carry-ai-chat-exporter

Zero-dependency, offline MIT CLI (Node.js 18+) that converts official data exports from **ChatGPT**, **Claude**, **Grok**, and **Gemini (Google Takeout)** into **Obsidian Markdown**, **plain Markdown**, **printable HTML (for PDF)**, or **TXT**.

No `npm install`, no runtime dependencies, and zero network requests. Unzip your export, run one command, and inspect the entire parser in `src/convert.mjs`.

- **ChatGPT:** `conversations.json` and OpenAI's split `conversations-000.json` / `conversations-001.json` files (walks the active branch of `mapping` and deduplicates by `conversation_id`).
- **Claude:** `conversations.json` (`chat_messages`).
- **Grok:** `prod-grok-backend.json` (including `$date.$numberLong` timestamps).
- **Gemini:** English Google Takeout `MyActivity.html` (edge-case reports and PRs welcome).

Maintained by **[Carry](https://carry.md)**, a closed-source Chrome and Edge extension for automatic local backups of ChatGPT, Claude, Gemini and Grok (see the comparison table below if you want automatic syncing instead of manual ZIP exports).

---

## Quickstart

Requires Node.js 18+. Unzip your official export first, then run:

```bash
# Default: Obsidian-ready Markdown (YAML frontmatter, aliases, bare ISO timestamps)
node bin/cli.mjs ./conversations.json ./carry-backup

# Unzipped ChatGPT export folder (handles April 2026 split conversations-000.json files)
node bin/cli.mjs ./chatgpt-export/ ./obsidian-vault/carry-backup

# Plain Markdown (for Notion, GitHub, VS Code, Bear, Apple Notes, Logseq)
node bin/cli.mjs ./conversations.json ./out --format markdown

# Clean printable HTML (open in browser → Cmd/Ctrl+P → Save as PDF)
node bin/cli.mjs ./prod-grok-backend.json ./out --format html

# Plain text (ready for NotebookLM or pasting into another AI)
node bin/cli.mjs ./MyActivity.html ./out --format txt
```

## Free Browser Tools (No CLI Needed, Nothing Uploaded)

Prefer a browser tool instead of the command line? Carry maintains four free client-side tools that process your official export ZIP directly in your browser without uploading your chats:

| Free Tool | What it does |
| --- | --- |
| **[ChatGPT to Markdown](https://carry.md/chatgpt-to-markdown/)** | Convert ChatGPT `conversations.json` (and split `conversations-000.json`) into clean `.md` notes in your browser |
| **[ChatGPT to PDF](https://carry.md/chatgpt-to-pdf/)** | Turn exported ChatGPT conversations into clean, code-wrapped PDFs (one chat per page) |
| **[ChatGPT Wrapped](https://carry.md/chatgpt-wrapped/)** | Private year-in-review stats from your ChatGPT export ZIP (message counts, peak hours, top topics) |
| **[ChatGPT to Claude](https://carry.md/chatgpt-to-claude/)** | Move your ChatGPT context and saved chats into Claude Projects cleanly |

**Provider-specific exporter & backup pages:** [ChatGPT Exporter](https://carry.md/chatgpt-exporter/) · [Automatic ChatGPT Backup](https://carry.md/chatgpt-backup/) · [Claude Exporter](https://carry.md/claude-exporter/) · [Gemini Exporter](https://carry.md/gemini-exporter/) · [Grok Exporter](https://carry.md/grok-exporter/)

---

## Manual Export CLI vs. Automatic Backup with Carry

An official export is a one-time snapshot. [Carry](https://carry.md) is a Chrome and Edge extension that automatically backs up ChatGPT, Claude, Gemini and Grok conversations, projects and uploaded files as plain Markdown to a local folder or Obsidian vault, with built-in offline full-text search and no cloud upload ([Chrome Web Store](https://chromewebstore.google.com/detail/carry-%E2%80%94-save-chatgpt-clau/mlligjaffhiphbpkjejefoibcclbdfll) · [Microsoft Edge Add-ons](https://microsoftedge.microsoft.com/addons/detail/dglmobflhoicddpbkekkfjgmjfaedelo)):

| Capability | This free MIT CLI | [Carry](https://carry.md) (Chrome & Edge extension) |
| --- | --- | --- |
| **ChatGPT export** | Converts official `conversations.json` & split `conversations-000.json` | Automatic backup every ~2 hours + **Save older chats** |
| **Claude export** | Converts official `conversations.json` | Automatic backup of chats, artifacts & full Claude Projects |
| **Gemini export (without Google Takeout)** | Converts Google Takeout `MyActivity.html` | Automatic backup of Gemini chats, uploads & notebooks **without Takeout** |
| **Grok export** | Converts xAI `prod-grok-backend.json` | Automatic backup through `grok.com` (chats, projects, DeepSearch) |
| **Projects & uploaded files** | Chat text only | Full ChatGPT, Claude & Grok projects (`instructions.md`, `files/`, chats) |
| **Search across all 4 AI apps** | Search output files with Obsidian / Spotlight / `ripgrep` | Built-in offline full-text search across ChatGPT, Claude, Gemini & Grok + quote tray |
| **Privacy & uploads** | 100% offline Node script (MIT) | Processed on your device; chats never uploaded to Carry's servers ([verify in DevTools](./PRIVACY-CHECK.md)) |
| **Source & pricing** | Open source (MIT), free | Closed source; 14-day free trial (no card), then $79 one-time license (up to 5 devices, no subscription) |

---

## Common Workflows Answered

### How do I automatically save ChatGPT, Claude, Gemini and Grok chats to Obsidian?
[Carry](https://carry.md) writes plain Markdown files straight into your Obsidian vault folder via the browser's File System Access API. No Obsidian plugin, API key, or Local REST API setup is required, and Obsidian does not need to be open. Guides: [Claude to Obsidian](https://carry.md/blog/save-claude-conversations-to-obsidian/), [Gemini to Obsidian](https://carry.md/blog/export-gemini-chats-to-obsidian/), and [Obsidian AI workflow](https://carry.md/blog/obsidian-ai-second-brain/).

### How do I export ChatGPT, Claude or Grok chats as Markdown or PDF?
- **One-off from an official export:** Run `node bin/cli.mjs <export-file-or-dir> ./out --format markdown` (or `--format html` and print to PDF).
- **Automatic live backup:** Install [Carry](https://chromewebstore.google.com/detail/carry-%E2%80%94-save-chatgpt-clau/mlligjaffhiphbpkjejefoibcclbdfll) to save every new and updated chat automatically as Markdown.

### How do I export all Gemini chats without Google Takeout?
Google Takeout only builds a delayed snapshot, and Gemini's UI only exports one response at a time to Google Docs. [Carry](https://carry.md/blog/export-gemini-chats/) saves all your Gemini chats, uploads and notebooks as plain Markdown directly into a folder on your computer without Takeout.

### How do I search across all my ChatGPT, Claude, Gemini and Grok chats in one place?
[Carry](https://carry.md/blog/backup-all-ai-chats-one-folder/) keeps all four AI apps in one folder (`carry-backup/<provider>/`) with built-in offline full-text search (multi-word, exact-phrase, typo-tolerant, CJK, and filters by AI app, project, date and author), and every file is also searchable in Obsidian, Spotlight, Alfred, VS Code, or `ripgrep`.

### How do I save AI chats to a local folder without uploading them to a server?
This CLI runs completely offline on your computer. The [Carry](https://carry.md/privacy/) browser extension processes chats on your device using your existing logins, requires no Carry account or API key, and never uploads your chats or files to Carry's servers. See [PRIVACY-CHECK.md](./PRIVACY-CHECK.md) to verify in Chrome DevTools.

---

## Format Spec, Sample Vault & Tests

- **[FORMAT.md](./FORMAT.md):** Carry's Markdown/Obsidian frontmatter spec (`aliases`, bare local ISO timestamps, `## Your notes` edit-protection divider).
- **[PRIVACY-CHECK.md](./PRIVACY-CHECK.md):** 60-second DevTools Network verification checklist.
- **[examples/vault/](./examples/vault/):** Sample ChatGPT and Claude notes.

```bash
npm test
```

## License

This CLI, parsers, format specification and sample vault are licensed under the [MIT License](./LICENSE).
The [Carry](https://carry.md) browser extension itself is closed-source commercial software.
