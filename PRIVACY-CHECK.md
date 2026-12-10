# Privacy & Network Verification Guide

The CLI in this repository is open-source (MIT) and makes **zero** network requests.

The [Carry](https://carry.md) Chrome and Edge extension is closed source. Because you should never take any browser extension's privacy claim on faith, here is how to verify Carry's network behavior yourself in 60 seconds:

## 1. Check requested permissions
- Carry does **not** request access to all websites (`<all_urls>`), your browsing history, bookmarks, or open tabs.
- Each AI app's site permission (`chatgpt.com`, `claude.ai`, `gemini.google.com`, `grok.com`) is requested only when you explicitly connect that app.

## 2. Inspect live requests in Chrome DevTools
1. Open `chrome://extensions`, enable **Developer mode**, and click **service worker** under Carry to open its DevTools console.
2. Switch to the **Network** tab and trigger a **Save all** run.
3. Verify every outbound request:
   - **Connected AI apps** (`chatgpt.com`, `claude.ai`, `gemini.google.com`, `grok.com`): reads your conversations using your existing signed-in browser session.
   - **`carry.md`**: fetches one small signed compatibility file (`fix.json`) and, if enabled, sends anonymous usage counts (never chat text, titles, or file contents — switch off **"Share usage and link carry.md visits"** in Carry's Settings).
   - **`api.polar.sh`**: only when activating or checking a paid license key.
   - **Zero** chat text, prompts, replies, or attachments are ever sent to Carry's servers.

Full details: https://carry.md/privacy/
