# Carry Markdown & Obsidian Note Format Specification

This document describes the plain-text Markdown format produced by this MIT CLI and by the [Carry](https://carry.md) browser extension.

## Folder layout

```text
carry-backup/
  chatgpt/
    2026-09-16-q3-orders-by-region.md
    projects/
      <project-name>/
        instructions.md
        files/
        2026-10-03-example-chat.md
  claude/
    2026-10-03-chapter-2-reading-plan.md
  gemini/
    2026-09-11-lisbon-first-month-budget.md
  grok/
    2026-09-29-hiking-newsletter-names.md
```

## Filenames

- Pattern: `YYYY-MM-DD-<slug>.md` (based on conversation creation date).
- In the Carry extension, filenames are minted once and matched by `conversation_id` on future updates, so renaming a note or continuing a conversation never creates duplicates or breaks `[[wikilinks]]`.

## Frontmatter

```yaml
---
conversation_id: "67a9f1c2-1234-4b56-89ab-0123456789cd"
provider: claude
title: "Chapter 2 reading plan"
aliases:
  - "Chapter 2 reading plan"
created: 2026-10-03T09:14:22
updated: 2026-10-03T10:02:11
---
```

Key Obsidian-specific choices:
- **Bare local ISO timestamps (`YYYY-MM-DDTHH:mm:ss`)** without a trailing `Z` or timezone offset, so Obsidian's native Date & time properties render cleanly without a `Type mismatch` warning.
- **`aliases`** includes the conversation title so typing `[[Title` in Obsidian suggests the note immediately even though the filename starts with a date.

## Edit-safe `## Your notes` divider

Every note ends with:

```markdown
---

## Your notes
```

In the Carry extension, anything you write below `## Your notes` is preserved byte-for-byte on every update. If you edit above the divider, Carry pauses overwrites for that note until you choose **Keep mine** or **Save latest**.
