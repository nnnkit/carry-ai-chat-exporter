---
conversation_id: "67a9f1c2-0001-4b56-89ab-0123456789cd"
provider: chatgpt
title: "Postgres migration plan"
aliases:
  - "Postgres migration plan"
created: 2026-09-16T09:14:22
updated: 2026-09-16T09:28:10
---

# Postgres migration plan

## You

Should we move our search index before or after migrating the orders table to Postgres?

## ChatGPT

Migrate the orders table first, then rebuild the search index against the new schema. Rebuilding the index twice doubles downtime and risks drift between old IDs and new UUID keys.

---

## Your notes

- Decision (2026-09-16): Migrate `orders` first; index rebuild runs in Phase 2.
